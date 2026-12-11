---
title: Low-Water Mark
slug: low-water-mark
category: distributed-systems
kind: pattern
summary: Track the lowest log index that anyone still needs, and treat everything below it as safe to discard.
aliases:
  - Low Watermark
  - Log Start Offset
tags:
  - log-management
  - storage
  - replication
  - distributed-systems
related:
  - write-ahead-log
  - segmented-log
  - high-water-mark
  - replicated-log
  - snapshot-event-sourcing
  - leader-and-followers
  - follower-reads
---

# Low-Water Mark

## Summary

A low-water mark is an index into a log that says "nothing below this point is needed any more". Everything under the mark is covered by a snapshot, has aged out of a retention window, or has been consumed by every reader that matters, so a cleaner may delete it. The pattern turns log cleanup from a guess into a rule that the whole system can reason about.

## Also known as

Low Watermark. Apache Kafka exposes it per partition as the log start offset. In Raft implementations it usually appears as the snapshot's last included index.

## Intent

Let a [Write-Ahead Log](../write-ahead-log/) shrink safely: compute, from everything that still depends on the log, the lowest index that must be kept, and allow only entries below that index to be removed.

## Problem

Imagine a three-node order-matching service that replicates its log from a leader to two followers. Every 10 minutes each node snapshots its order book. The log on disk keeps growing, so an engineer adds a cron job that deletes log segments older than the latest snapshot.

It works for weeks. Then one follower is paused for a kernel upgrade that takes 25 minutes. While it is down, the leader takes two snapshots and deletes the log behind them. When the follower comes back and asks for entries from index 1,804,220 onward, they are gone. The leader cannot help, the follower cannot catch up, and an operator has to rebuild it by hand at 3 a.m.

The opposite mistake is just as real. A PostgreSQL replication slot for a decommissioned analytics replica keeps the primary from removing any WAL it has not consumed. Nobody notices until the primary's disk fills and the database stops accepting writes.

Both failures come from the same gap: no single, explicit value says how far back the log must reach, computed from who still needs it.

## Context and forces

- **Disks are finite.** A log that is never cleaned eventually stops the service.
- **Several parties depend on old entries.** Recovery needs entries after the last snapshot; lagging followers need entries they have not fetched; consumers need entries they have not processed.
- **Some dependents should not get a veto.** A follower that has been offline for a day should be rebuilt from a snapshot, not allowed to pin the log forever.
- **Cleanup should be cheap.** Deleting individual entries is expensive; deleting whole files is not.
- **Marks must not go backward.** Once entries are deleted they cannot come back, so any value computed after deletion must be at least as high as before.

## Solution

Maintain a low-water mark per log. Compute it periodically as the minimum of the positions that still matter, clamp it so it never decreases, and let a background cleaner delete everything strictly below it.

There are two common ways to compute it, and many systems combine them:

- **Snapshot-based.** After a snapshot that includes every entry up to index N, recovery no longer needs entries 1 to N, so the candidate mark is N + 1. Raft, etcd, and Apache ZooKeeper work this way.
- **Time-based or size-based.** Entries older than a retention period, or beyond a total size budget, are below the mark regardless of who has read them. Kafka's default retention works this way, because consumers are expected to keep up or lose data.

On top of either, a leader that streams its log to followers or consumers lowers the candidate to the oldest position still being read, but only for readers that are active and not too far behind. Readers that fall past a cap lose their veto and must catch up from a snapshot.

The participants are:

- **Log**: usually a [Segmented Log](../segmented-log/), so cleanup removes whole files.
- **Snapshot store**: reports the index covered by the latest durable snapshot.
- **Progress tracker**: reports the next index each follower or consumer will read, and when it was last seen.
- **Low-water mark calculator**: combines those inputs with the policy (lag cap, staleness timeout, retention) into a single index.
- **Cleaner**: applies the mark to the log and reports what limited it, so operators can see why disk is not shrinking.

## Structure

```mermaid
flowchart LR
    D["Deleted segments<br/>(below low-water mark)"] --- L["Low-water mark<br/>first index kept"]
    L --- K["Entries kept for recovery<br/>and lagging followers"]
    K --- H["High-water mark<br/>last committed index"]
    H --- U["Uncommitted tail"]
```

Read the log from left to right. Everything before the low-water mark is gone. Between the low-water mark and the [High-Water Mark](../high-water-mark/) are committed entries that are still kept, either because the latest snapshot does not include them or because a follower still needs them. After the high-water mark are entries that exist on the leader but are not yet committed. Both marks only ever move right.

## Example

The cleaner below runs on a leader for an order-matching service. It starts from the snapshot, lowers the mark for active followers that are within the lag cap, never moves the mark backward, and reports which input limited it.

```typescript
export interface TruncatableLog {
  readonly firstIndex: number;
  readonly lastIndex: number;
  removeSegmentsBelow(lowWaterMark: number): Promise<number>;
}

export interface SnapshotStore {
  latest(): Promise<{ lastIncludedIndex: number } | undefined>;
}

export interface ReaderProgress {
  readerId: string;
  nextIndex: number; // next entry this reader will request
  lastSeenAt: number; // epoch milliseconds
}

export interface CleanerOptions {
  maxLagEntries: number; // readers further behind must use a snapshot
  staleReaderMs: number; // readers silent this long lose their veto
  now?: () => number;
}

export interface CleanResult {
  lowWaterMark: number;
  limitedBy: string;
  segmentsRemoved: number;
}

export class LogCleaner {
  private lowWaterMark: number;
  private readonly now: () => number;

  constructor(
    private readonly log: TruncatableLog,
    private readonly snapshots: SnapshotStore,
    private readonly readers: () => ReaderProgress[],
    private readonly options: CleanerOptions,
  ) {
    this.lowWaterMark = log.firstIndex;
    this.now = options.now ?? Date.now;
  }

  get current(): number {
    return this.lowWaterMark;
  }

  async runOnce(): Promise<CleanResult> {
    const snapshot = await this.snapshots.latest();
    if (!snapshot) {
      return { lowWaterMark: this.lowWaterMark, limitedBy: "no snapshot yet", segmentsRemoved: 0 };
    }

    let candidate = snapshot.lastIncludedIndex + 1;
    let limitedBy = "snapshot";
    const now = this.now();

    for (const reader of this.readers()) {
      const active = now - reader.lastSeenAt <= this.options.staleReaderMs;
      const withinLag = this.log.lastIndex - reader.nextIndex <= this.options.maxLagEntries;
      if (active && withinLag && reader.nextIndex < candidate) {
        candidate = reader.nextIndex;
        limitedBy = "reader " + reader.readerId;
      }
    }

    if (candidate <= this.lowWaterMark) {
      return { lowWaterMark: this.lowWaterMark, limitedBy, segmentsRemoved: 0 };
    }
    this.lowWaterMark = candidate; // monotonic: only ever moves forward
    const segmentsRemoved = await this.log.removeSegmentsBelow(candidate);
    return { lowWaterMark: candidate, limitedBy, segmentsRemoved };
  }

  start(intervalMs: number, onResult: (result: CleanResult) => void): () => void {
    let running = false;
    const timer = setInterval(async () => {
      if (running) return; // skip a tick rather than overlap
      running = true;
      try {
        onResult(await this.runOnce());
      } catch (error) {
        console.error("log cleaner failed", error);
      } finally {
        running = false;
      }
    }, intervalMs);
    return () => clearInterval(timer);
  }
}
```

The leader wires the cleaner to its log, its snapshot store, and the follower progress it already tracks for replication. When a follower asks for an entry below the low-water mark, the leader answers with a snapshot instead.

```typescript
declare const orderLog: TruncatableLog & { read(from: number, max: number): Promise<unknown[]> };
declare const snapshotStore: SnapshotStore & { open(): Promise<ReadableStream<Uint8Array>> };
declare const followerProgress: Map<string, ReaderProgress>;

const cleaner = new LogCleaner(orderLog, snapshotStore, () => [...followerProgress.values()], {
  maxLagEntries: 5_000_000,
  staleReaderMs: 15 * 60_000,
});

const stopCleaner = cleaner.start(30_000, (result) => {
  if (result.segmentsRemoved > 0 || result.limitedBy.startsWith("reader")) {
    console.info("low-water mark " + result.lowWaterMark + " (limited by " + result.limitedBy + ")");
  }
});

type FetchReply =
  | { kind: "entries"; entries: unknown[] }
  | { kind: "install-snapshot"; stream: ReadableStream<Uint8Array> };

async function handleFetch(followerId: string, fromIndex: number): Promise<FetchReply> {
  followerProgress.set(followerId, { readerId: followerId, nextIndex: fromIndex, lastSeenAt: Date.now() });
  if (fromIndex < cleaner.current) {
    return { kind: "install-snapshot", stream: await snapshotStore.open() };
  }
  return { kind: "entries", entries: await orderLog.read(fromIndex, 1_000) };
}

process.once("SIGTERM", stopCleaner);
```

The follower from the problem story, back after 25 minutes, is either still within the lag cap (and its position held the log for it) or beyond it (and it receives a snapshot). Either way, it recovers without a human.

## When to use

- You keep a [Write-Ahead Log](../write-ahead-log/) or [Replicated Log](../replicated-log/) and must reclaim space while the system runs.
- You take periodic snapshots and want recovery to start from them.
- Followers, replicas, or consumers read your log at different speeds, and some of them may go offline for a while.
- You need to explain to operators why the log is or is not shrinking.
- Your log is append-only and stored in segments, so discarding a prefix is cheap.

## When to not use

- The log is the permanent record and must never be truncated, as in an [Event Sourcing](../event-sourcing/) store or an audit trail. Snapshots there speed up reads but do not license deletion.
- You need to decide which entries readers may see. That is the [High-Water Mark](../high-water-mark/), which marks the commit point at the other end of the log.
- You need to remove specific records, not a prefix: for example the superseded values of each key. That is log compaction by key, which rewrites segments.
- You are tracking event-time progress in a stream processor (the "watermark" of Apache Flink or Apache Beam). That is a different concept that happens to share a name: it estimates how complete the input is, not what can be deleted.
- Every reader is a durable consumer whose data must never be lost, and you cannot afford a snapshot path. Then retention must follow the slowest consumer, and you should alert on lag rather than cap it.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Disk use is bounded and predictable | Cleanup is only as fresh as the latest snapshot |
| A single, explainable value governs deletion | Readers that fall past the cap need a snapshot transfer, which is expensive |
| Lagging followers can be protected deliberately | Holding the mark for readers trades disk space for their convenience |
| Works naturally with segmented logs | Snapshot-based marks require deterministic, consistent snapshots |
| Monotonic marks make reasoning and testing simple | One more background process to monitor and tune |

The central tension is between reclaiming space and serving slow readers. A mark that follows only the snapshot keeps disks small but forces every lagging follower through a full snapshot transfer, which can be far bigger than the log it missed. A mark that waits for every reader is kind to followers until one of them dies and the disk fills. A lag cap (in entries, bytes, or time) and a staleness timeout give you an explicit dial between the two. PostgreSQL's `max_slot_wal_keep_size` setting exists for exactly this reason.

## Implementation notes

- **Snapshot first, then advance.** Only raise the mark after the snapshot is durable, including a flushed directory entry. A mark that runs ahead of a lost snapshot loses data.
- **Never go backward.** Persist the mark, or derive it from the first remaining segment at startup, and clamp every computed candidate to be at least the current value.
- **Report what limits the mark.** "Limited by reader follower-3" on a dashboard saves a lot of debugging when disks grow.
- **Bound snapshot transfers.** Installing a snapshot competes with normal replication for bandwidth. Stream it in chunks and rate-limit it.
- **Combine with retention.** Time-based retention gives consumers a predictable guarantee ("7 days of history"), while snapshot-based marks protect recovery. Many systems keep the later of the two.
- **Test the edge.** Simulate a follower that stops just below the cap, just above it, and one that returns exactly when its segment is being deleted.

## Known uses

- The Raft paper describes log compaction through snapshots: once a snapshot is written, the log up to its last included index can be discarded, and lagging followers receive the snapshot through an InstallSnapshot call.
- etcd takes Raft snapshots and releases older write-ahead log files; separately, its key-value store compacts revision history below a chosen revision.
- Apache ZooKeeper writes periodic snapshots and transaction logs, and its purge settings remove old ones while keeping a configured number of recent snapshots.
- Apache Kafka advances each partition's log start offset through time-based or size-based retention, or explicitly through the DeleteRecords API.
- PostgreSQL removes or recycles WAL segments after checkpoints, keeps extra WAL for replication slots, and caps that retention with `max_slot_wal_keep_size`.

## Related patterns

- [Write-Ahead Log](../write-ahead-log/): the log whose prefix the low-water mark lets you discard.
- [Segmented Log](../segmented-log/): makes discarding a prefix a matter of deleting files.
- [High-Water Mark](../high-water-mark/): the commit point at the other end; the low-water mark is always at or below it.
- [Snapshot](../snapshot-event-sourcing/): the checkpoint that makes old entries redundant.
- [Replicated Log](../replicated-log/): lagging followers in a replicated log are the main reason to hold the mark back.
- [Leader and Followers](../leader-and-followers/): the leader tracks follower progress and serves snapshots to those that fell behind.
- [Follower Reads](../follower-reads/): followers serving reads must stay reasonably current, which makes lag caps visible to users.

## References and further reading

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Chapter "Low-Water Mark". <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, "Low-Water Mark", martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/low-watermark.html>
- Diego Ongaro and John Ousterhout, "In Search of an Understandable Consensus Algorithm", USENIX Annual Technical Conference, 2014, section 7 on log compaction. <https://raft.github.io/raft.pdf>
- Diego Ongaro, *Consensus: Bridging Theory and Practice*, PhD dissertation, Stanford University, 2014.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. <https://dataintensive.net/>
- etcd documentation, "Maintenance" (history compaction and defragmentation). <https://etcd.io/docs/v3.5/op-guide/maintenance/>
- PostgreSQL documentation, "Replication" configuration, including `max_slot_wal_keep_size`. <https://www.postgresql.org/docs/current/runtime-config-replication.html>
- Apache Kafka documentation, log retention settings. <https://kafka.apache.org/documentation/>
