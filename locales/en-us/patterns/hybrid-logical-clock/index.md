---
title: Hybrid Logical Clock
slug: hybrid-logical-clock
category: distributed-systems
kind: pattern
summary: Combine a node's physical clock with a Lamport-style counter so that timestamps stay close to wall time, never go backward, and still order cause before effect across nodes.
aliases:
  - HLC
  - Hybrid clock
  - Hybrid time
tags:
  - logical-time
  - causality
  - multiversion-concurrency-control
  - distributed-systems
related:
  - lamport-clock
  - clock-bound-wait
  - versioned-value
  - version-vector
  - generation-clock
  - follower-reads
  - replicated-log
---

# Hybrid Logical Clock

## Summary

A hybrid logical clock (HLC) produces timestamps made of two parts: the largest physical time the node has seen, and a small counter that breaks ties. It behaves like a [Lamport Clock](../lamport-clock/), so an effect always gets a larger timestamp than its cause, but its timestamps also stay within the clock-synchronization error of real time. You get timestamps that you can sort, that respect causality, and that you can still read as "around 14:03:07 UTC".

## Also known as

HLC, hybrid clock (Joshi's name), hybrid time. Kulkarni and colleagues introduced the algorithm in 2014 under the title "Logical Physical Clocks".

## Intent

Give every event a compact, monotonic timestamp that respects causality like a logical clock and approximates wall time like a physical clock, so the same value can version data, order events, and answer "as of" time queries.

## Problem

A payments ledger runs in two regions. Each region's database replica stamps ledger entries so it can serve consistent snapshot reads, the backbone of [multiversion concurrency control](https://en.wikipedia.org/wiki/Multiversion_concurrency_control): "show this account's balance as of 15:00". Finance also wants end-of-day reports by wall-clock time.

You try wall-clock timestamps first. Region B's clock runs 40 milliseconds behind region A's. A customer deposits $100 in region A, stamped 15:00:00.010. The deposit replicates to region B, where a withdrawal of $80 that depends on it is stamped 14:59:59.995 by B's lagging clock. Now a snapshot "as of 15:00:00.000" shows the withdrawal without the deposit, and the account appears overdrawn. Worse, when NTP steps B's clock backward, two consecutive writes on B can get decreasing timestamps.

You try a Lamport clock next. Causality is fixed, but the timestamps are bare counters. Region A's counter is at 8,412,331 and B's at 2,190,004; neither means anything to the finance team, and "as of 15:00" cannot be translated into a counter value.

You need both properties in one timestamp.

## Context and forces

- **Causality must be respected.** If one write depends on another, its timestamp must be larger, whatever the hardware clocks say.
- **Timestamps should mean something.** Snapshot reads, time-to-live, audit trails, and debugging all want a timestamp close to real time.
- **Clocks are only loosely synchronized.** [NTP](https://en.wikipedia.org/wiki/Network_Time_Protocol) keeps skew within milliseconds on a good day and much more on a bad one. Specialized hardware such as atomic clocks is not available to most teams.
- **Timestamps must fit the storage format.** A single 64-bit integer is ideal for keys and indexes.
- **Monotonicity is required locally.** A node must never issue a timestamp lower than one it already issued, even if its clock is stepped back.
- **Faulty clocks exist.** One node with a clock an hour ahead must not drag the whole cluster's timestamps into the future.

## Solution

Each node keeps the last timestamp it issued, a pair `(wallTime, logical)`. `wallTime` is the largest physical time the node has observed, from its own clock or from messages. `logical` counts events that share the same `wallTime`.

For a local or send event, read the physical clock `pt`:

- If `pt` is greater than `wallTime`, set `wallTime = pt` and `logical = 0`.
- Otherwise, keep `wallTime` and increment `logical`. This is how the clock stays monotonic when physical time stalls or goes backward.

For a receive event carrying `(remoteWall, remoteLogical)`, set `wallTime` to the maximum of the local `wallTime`, `remoteWall`, and `pt`. Then set `logical` according to which of them supplied the maximum: one more than the larger of the matching counters, or zero if physical time alone moved ahead.

Compare timestamps by `wallTime` first and `logical` second. Kulkarni and colleagues prove that `wallTime` never drifts from true physical time by more than the clock-synchronization bound, and that the counter stays small. That makes the pair fit in 64 bits: 48 bits of milliseconds and 16 bits of counter.

The participants are:

- **Physical clock**: the node's ordinary wall clock, synchronized by NTP or similar.
- **Hybrid clock**: the per-node state and the two update rules.
- **Hybrid timestamp**: the `(wallTime, logical)` pair, often packed into one integer.
- **Maximum offset**: a configured bound on clock skew; a remote timestamp too far in the future is rejected instead of adopted.

HLC is not a cure for uncertainty. Two causally unrelated events on different nodes are still ordered by their imperfect physical clocks. Systems that need external consistency (if transaction T1 commits before T2 starts in real time, T1's timestamp is lower) add an uncertainty interval or a [Clock-Bound Wait](../clock-bound-wait/) on top of HLC.

## Structure

```mermaid
sequenceDiagram
    participant A as Region A (clock 15:00:00.010)
    participant B as Region B (clock 14:59:59.970)
    Note over A: deposit stamped (15:00:00.010, 0)
    A->>B: replicate deposit (15:00:00.010, 0)
    Note over B: wallTime = max(own, remote, pt) = 15:00:00.010
    Note over B: logical = remote + 1 = 1
    Note over B: withdrawal stamped (15:00:00.010, 2)
    B->>A: replicate withdrawal (15:00:00.010, 2)
    Note over A,B: snapshot at 15:00:00.000 shows neither; at 15:00:00.011 shows both
```

Region B's physical clock lags, but receiving the deposit pulls B's `wallTime` forward to A's value. B's next local event, the withdrawal, gets the same `wallTime` and a larger counter, so it sorts after the deposit. Once B's physical clock passes 15:00:00.010, its timestamps return to tracking its own clock with a counter of zero.

## Example

The clock is a small class with an injectable physical clock and a skew guard.

```typescript
export interface HybridTimestamp {
  readonly wallTime: number; // milliseconds since the Unix epoch
  readonly logical: number;
}

export function compareHlc(a: HybridTimestamp, b: HybridTimestamp): number {
  return a.wallTime !== b.wallTime ? a.wallTime - b.wallTime : a.logical - b.logical;
}

const LOGICAL_BITS = 16n;
const MAX_LOGICAL = (1 << 16) - 1;

/** Packs into a sortable 64-bit value: 48 bits of milliseconds, 16 bits of counter. */
export function encodeHlc(ts: HybridTimestamp): bigint {
  if (ts.logical > MAX_LOGICAL) throw new RangeError("logical counter overflow");
  return (BigInt(ts.wallTime) << LOGICAL_BITS) | BigInt(ts.logical);
}

export function decodeHlc(value: bigint): HybridTimestamp {
  return { wallTime: Number(value >> LOGICAL_BITS), logical: Number(value & BigInt(MAX_LOGICAL)) };
}

export class ClockSkewError extends Error {
  constructor(readonly remote: HybridTimestamp, readonly localPhysical: number) {
    super(`remote timestamp is ${remote.wallTime - localPhysical} ms ahead of local clock`);
    this.name = "ClockSkewError";
  }
}

export class HybridLogicalClock {
  private last: HybridTimestamp = { wallTime: 0, logical: 0 };

  constructor(
    private readonly maxOffsetMs: number,
    private readonly physicalNow: () => number = Date.now,
  ) {}

  /** Timestamp for a local event or an outgoing message. */
  now(): HybridTimestamp {
    const pt = this.physicalNow();
    this.last =
      pt > this.last.wallTime
        ? { wallTime: pt, logical: 0 }
        : { wallTime: this.last.wallTime, logical: this.last.logical + 1 };
    return this.last;
  }

  /** Timestamp for an event caused by a message stamped elsewhere. */
  update(remote: HybridTimestamp): HybridTimestamp {
    const pt = this.physicalNow();
    if (remote.wallTime - pt > this.maxOffsetMs) throw new ClockSkewError(remote, pt);

    const local = this.last;
    const wallTime = Math.max(local.wallTime, remote.wallTime, pt);
    let logical: number;
    if (wallTime === local.wallTime && wallTime === remote.wallTime) {
      logical = Math.max(local.logical, remote.logical) + 1;
    } else if (wallTime === local.wallTime) {
      logical = local.logical + 1;
    } else if (wallTime === remote.wallTime) {
      logical = remote.logical + 1;
    } else {
      logical = 0;
    }
    this.last = { wallTime, logical };
    return this.last;
  }
}
```

A ledger replica uses HLC timestamps as entry versions, adopts timestamps from replicated entries, and answers "balance as of" queries with wall-clock times.

```typescript
interface LedgerEntry {
  entryId: string;
  accountId: string;
  amountCents: number; // positive for credits, negative for debits
  stamp: HybridTimestamp;
}

export class LedgerReplica {
  private readonly entries: LedgerEntry[] = [];

  constructor(readonly region: string, private readonly clock: HybridLogicalClock) {}

  post(accountId: string, amountCents: number): LedgerEntry {
    const entry = { entryId: crypto.randomUUID(), accountId, amountCents, stamp: this.clock.now() };
    this.entries.push(entry);
    return entry;
  }

  applyReplicated(entry: LedgerEntry): void {
    this.clock.update(entry.stamp); // pulls our clock past the cause
    this.entries.push(entry);
  }

  balanceAsOf(accountId: string, wallTimeMs: number): number {
    const cutoff: HybridTimestamp = { wallTime: wallTimeMs, logical: MAX_LOGICAL };
    return this.entries
      .filter((e) => e.accountId === accountId && compareHlc(e.stamp, cutoff) <= 0)
      .reduce((sum, e) => sum + e.amountCents, 0);
  }
}

// Region B's clock runs 40 ms behind region A's.
const base = Date.parse("2026-03-02T15:00:00.010Z");
const regionA = new LedgerReplica("eu-west", new HybridLogicalClock(500, () => base));
const regionB = new LedgerReplica("us-east", new HybridLogicalClock(500, () => base - 40));

const deposit = regionA.post("acct-118", 10_000);
regionB.applyReplicated(deposit);
const withdrawal = regionB.post("acct-118", -8_000);
regionA.applyReplicated(withdrawal);

console.log(compareHlc(deposit.stamp, withdrawal.stamp) < 0);                 // true
console.log(regionB.balanceAsOf("acct-118", Date.parse("2026-03-02T15:00:00.011Z"))); // 2000
console.log(encodeHlc(withdrawal.stamp).toString(16)); // sortable key for storage
```

The withdrawal sorts after the deposit even though region B's physical clock says it happened earlier, and every replica gives the same answer for any "as of" time. The `maxOffsetMs` guard turns a badly wrong clock into a visible error instead of silent timestamp inflation; CockroachDB, for example, shuts down a node whose clock is too far out of sync with the rest of the cluster.

## When to use

- You version data with timestamps for snapshot reads or MVCC and need versions to respect causality across nodes.
- Users or downstream systems query by wall-clock time ("as of", time-to-live, retention) and you also need correct causal order.
- You want one 64-bit, sortable timestamp that works as a database key, an event order, and a log field humans can read.
- Your clocks are synchronized by NTP or a cloud time service, with a skew bound you can monitor, but you have no specialized time hardware.
- You merge events from many services and want both causal order and approximate real-time placement.

## When to not use

- You need to detect concurrent updates and keep both. HLC orders them arbitrarily, as Lamport clocks do; use a [Version Vector](../version-vector/).
- You need strict external consistency for transactions that do not communicate. HLC alone is not enough; add uncertainty handling or a [Clock-Bound Wait](../clock-bound-wait/).
- You cannot bound clock skew at all, for example on user devices with arbitrary clocks. The `wallTime` part then means little, and a pure Lamport clock is more honest.
- Wall-clock meaning is irrelevant to you. A plain [Lamport Clock](../lamport-clock/) is simpler and smaller.
- A single leader already assigns every version, as in a [Replicated Log](../replicated-log/); its index is the order.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Respects causality like a Lamport clock | Still depends on reasonably synchronized physical clocks |
| Timestamps are close to real time and readable as dates | Concurrent events are ordered by skewed clocks, not by truth |
| Monotonic even when the physical clock steps backward | A node with a fast clock pulls others forward until real time catches up |
| Fits in 64 bits; usable as a sort key and MVCC version | Requires a configured maximum offset and monitoring to enforce it |
| No special hardware required | Does not give external consistency on its own |

The central tension is between how much you trust physical clocks and how much you need from timestamps. HLC trusts clocks just enough to keep timestamps meaningful, and never so much that a lagging clock can reorder cause and effect. The price is that correctness for unrelated events still rests on a skew bound. Spanner removes that dependence by waiting out a hardware-backed uncertainty interval; HLC-based systems instead make the bound explicit, monitor it, and handle reads that fall inside it with retries or uncertainty restarts. Choose HLC when bounded skew is an assumption you can defend and monitor.

## Implementation notes

- **Persist or bound the last timestamp on restart.** After a crash, either reload the last issued `wallTime` or wait until the physical clock passes it, so the node never issues a lower timestamp.
- **Enforce the maximum offset.** Reject or quarantine messages whose timestamp is far ahead, and alert on nodes whose clocks drift. One bad clock otherwise drags every node forward.
- **Pack consistently.** Choose the bit split once (for example 48 bits of milliseconds and 16 bits of counter) and treat overflow of the counter as a bug indicator.
- **Thread timestamps through every message,** including client responses, so clients can carry causality across nodes as with Lamport clocks.
- **Use a dedicated time source in tests.** Inject the physical clock as in the example; simulate skew, backward steps, and a node with a clock an hour fast.
- **Read uncertainty.** When a read at timestamp `t` sees a value stamped slightly above `t` but within the maximum offset, you cannot tell whether it happened before the read in real time. CockroachDB restarts such reads at a higher timestamp.

## Known uses

- CockroachDB uses HLC timestamps for MVCC versions and transaction ordering, with a configured maximum clock offset.
- YugabyteDB uses hybrid logical clocks for its distributed transactions and MVCC.
- MongoDB's cluster time, used for causal consistency sessions since version 3.6, is a hybrid logical clock described by Tyulenev and colleagues.
- Joshi's catalog describes a hybrid clock for versioning values in a key-value store, building on Lamport clocks.

## Related patterns

- [Lamport Clock](../lamport-clock/): the purely logical ancestor; HLC adds physical time to it.
- [Clock-Bound Wait](../clock-bound-wait/): waits out clock uncertainty to give external consistency, often on top of HLC timestamps.
- [Versioned Value](../versioned-value/): stores values under versions; HLC timestamps are a common version format.
- [Version Vector](../version-vector/): tracks per-node history to detect concurrency, which HLC cannot do.
- [Generation Clock](../generation-clock/): orders leadership periods rather than individual events.
- [Follower Reads](../follower-reads/): serving reads from followers at a safe HLC timestamp is a common way to use the clock.
- [Replicated Log](../replicated-log/): an alternative source of total order when a single leader sequences writes.

## References and further reading

- Sandeep S. Kulkarni, Murat Demirbas, Deepak Madappa, Bharadwaj Avva, and Marcelo Leone, "Logical Physical Clocks", Proceedings of the 18th International Conference on Principles of Distributed Systems (OPODIS), Springer, 2014. Extended version as a University at Buffalo technical report: <https://cse.buffalo.edu/tech-reports/2014-04.pdf>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Chapter "Hybrid Clock". <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, "Hybrid Clock", martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/hybrid-clock.html>
- Leslie Lamport, "Time, Clocks, and the Ordering of Events in a Distributed System", *Communications of the ACM* 21(7), 1978. <https://lamport.azurewebsites.net/pubs/time-clocks.pdf>
- Spencer Kimball and Irfan Sharif, "Living without atomic clocks: Where CockroachDB and Spanner diverge", Cockroach Labs blog. <https://www.cockroachlabs.com/blog/living-without-atomic-clocks/>
- James C. Corbett and colleagues, "Spanner: Google's Globally-Distributed Database", OSDI, 2012. <https://research.google/pubs/spanner-googles-globally-distributed-database-2/>
- Misha Tyulenev and colleagues, "Implementation of Cluster-wide Logical Clock and Causal Consistency in MongoDB", Proceedings of the ACM SIGMOD International Conference on Management of Data, 2019.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 8, "Unreliable Clocks". <https://dataintensive.net/>
- Wikipedia, "Clock synchronization". <https://en.wikipedia.org/wiki/Clock_synchronization>
