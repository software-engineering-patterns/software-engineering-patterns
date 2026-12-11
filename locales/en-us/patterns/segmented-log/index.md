---
title: Segmented Log
slug: segmented-log
category: distributed-systems
kind: pattern
summary: Split one ever-growing log into a sequence of bounded segment files, so old data can be deleted a file at a time and startup only scans the newest segment.
aliases:
  - Log Segments
  - Rolling Log
tags:
  - storage
  - log-management
  - recovery
  - distributed-systems
related:
  - write-ahead-log
  - low-water-mark
  - high-water-mark
  - replicated-log
  - snapshot-event-sourcing
  - event-sourcing
  - fixed-partitions
---

# Segmented Log

## Summary

A segmented log stores one logical log as a series of physical files, each holding a contiguous range of entries. New entries go to the newest, active segment; when it reaches a size or age limit, it is closed and a new one starts. Because old data lives in closed, immutable files, cleaning up means deleting whole files, and recovery only needs to scan the active one.

## Also known as

Log Segments, Rolling Log. Apache Kafka calls the act of starting a new segment "rolling" the log.

## Intent

Keep a [Write-Ahead Log](../write-ahead-log/) manageable as it grows: make cleanup cheap, keep recovery fast, and keep individual files small enough to copy, checksum, and reason about.

## Problem

Suppose a payments ledger service appends every transfer to a single write-ahead log file. After a month the file is 400 GB. Three things now hurt.

First, cleanup. A nightly snapshot captures the ledger's balances, so everything in the log before that snapshot is redundant. But you cannot cheaply remove the first 390 GB of a file. Operating systems support truncating the end of a file, not the beginning, so you would have to copy the last 10 GB to a new file and swap it in, while writes keep arriving.

Second, startup. The server must find the end of the log and the last valid entry. With one giant file, finding where a given index lives means scanning from the start or maintaining a separate index that is itself expensive to keep correct.

Third, operations. Backing up, replicating to a new follower, or verifying checksums on one enormous file is slow and all-or-nothing. A single corrupt block taints the whole thing.

## Context and forces

- **Logs only grow at the end.** Appends are sequential; deletion happens at the beginning. A single file supports the first well and the second badly.
- **Deleting a file is cheap and atomic.** Rewriting the start of a large file is neither.
- **Readers need random access by index.** Followers catching up and consumers replaying from an offset must find "entry 1,250,000" quickly.
- **Many small files cost something too.** Each open file uses a descriptor and some memory; too many segments slow down directory listing and lookups.
- **Recovery must still be correct.** Only the active segment can have a torn tail; closed segments are complete by construction.

## Solution

Divide the log into segments. Each segment is a file named after the index of its first entry (its base index), zero-padded so that lexical order equals numeric order. Exactly one segment, the last, is active and accepts appends. When the active segment exceeds a configured size (or age), the writer closes it and opens a new segment whose base index is the next index to be written.

The participants are:

- **Segment**: an immutable (once closed) file holding entries from its base index up to the entry before the next segment's base index.
- **Active segment**: the only segment open for writing.
- **Segment directory**: the ordered list of segments, rebuilt at startup from file names alone.
- **Lookup**: maps a log index to the segment that contains it, by binary search over base indexes.
- **Cleaner**: deletes whole segments whose last index is below a [Low-Water Mark](../low-water-mark/).

Startup becomes cheap: list the directory, parse base indexes from the names, and scan only the active segment to find the last entry and truncate any torn tail. The last index of every closed segment is simply the next segment's base index minus one.

## Structure

```mermaid
flowchart LR
    W[Log writer] -->|append| A
    subgraph Log directory
      S1["00000000000000000001.log<br/>entries 1 to 48,211"]
      S2["00000000000000048212.log<br/>entries 48,212 to 97,530"]
      A["00000000000000097531.log<br/>active segment"]
    end
    R[Reader at index 60,000] -->|binary search on base index| S2
    C[Cleaner] -->|delete when below low-water mark| S1
```

The writer only ever touches the active segment. A reader asking for index 60,000 finds the last segment whose base index is at most 60,000 (the second file) and reads forward from there, crossing into later segments as needed. The cleaner compares each closed segment's last index with the low-water mark and removes files that fall wholly below it. Segments that straddle the mark stay, so cleanup is slightly conservative but never needs to rewrite a file.

## Example

The example stores ledger entries as newline-delimited JSON to keep the focus on segmentation. In production you would frame entries with lengths and checksums and flush them exactly as the [Write-Ahead Log](../write-ahead-log/) entry shows.

```typescript
import { appendFile, mkdir, readdir, readFile, stat, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";

export interface Entry<T> {
  index: number;
  data: T;
}

interface Segment {
  baseIndex: number;
  lastIndex: number; // baseIndex - 1 when empty
  sizeBytes: number;
  path: string;
}

const SUFFIX = ".log";
const segmentName = (baseIndex: number): string => String(baseIndex).padStart(20, "0") + SUFFIX;

async function readSegment<T>(path: string): Promise<{ entries: Entry<T>[]; validBytes: number }> {
  const text = await readFile(path, "utf8");
  const entries: Entry<T>[] = [];
  let validBytes = 0;
  for (const line of text.split("\n")) {
    if (line === "") break;
    try {
      entries.push(JSON.parse(line) as Entry<T>);
      validBytes += Buffer.byteLength(line, "utf8") + 1;
    } catch {
      break; // torn tail from a crash mid-append
    }
  }
  return { entries, validBytes };
}

export class SegmentedLog<T> {
  private segments: Segment[] = [];

  private constructor(private readonly dir: string, private readonly maxSegmentBytes: number) {}

  static async open<T>(dir: string, maxSegmentBytes = 64 * 1024 * 1024): Promise<SegmentedLog<T>> {
    await mkdir(dir, { recursive: true });
    const log = new SegmentedLog<T>(dir, maxSegmentBytes);
    const bases = (await readdir(dir))
      .filter((name) => name.endsWith(SUFFIX))
      .map((name) => Number(name.slice(0, -SUFFIX.length)))
      .sort((a, b) => a - b);

    for (const [i, baseIndex] of bases.entries()) {
      const path = join(dir, segmentName(baseIndex));
      const next = bases[i + 1];
      if (next !== undefined) {
        // Closed segment: its range follows from the file names alone.
        const { size } = await stat(path);
        log.segments.push({ baseIndex, lastIndex: next - 1, sizeBytes: size, path });
      } else {
        // Active segment: the only one that needs a scan.
        const { entries, validBytes } = await readSegment<T>(path);
        const { size } = await stat(path);
        if (validBytes < size) {
          const valid = (await readFile(path)).subarray(0, validBytes);
          await writeFile(path, valid);
        }
        log.segments.push({ baseIndex, lastIndex: entries.at(-1)?.index ?? baseIndex - 1, sizeBytes: validBytes, path });
      }
    }
    return log;
  }

  get firstIndex(): number {
    return this.segments[0]?.baseIndex ?? 1;
  }

  get lastIndex(): number {
    return this.segments.at(-1)?.lastIndex ?? 0;
  }

  async append(data: T): Promise<Entry<T>> {
    let active = this.segments.at(-1);
    if (!active || active.sizeBytes >= this.maxSegmentBytes) active = this.roll();
    const entry: Entry<T> = { index: this.lastIndex + 1, data };
    const line = JSON.stringify(entry) + "\n";
    await appendFile(active.path, line, "utf8"); // flush omitted; see Write-Ahead Log
    active.lastIndex = entry.index;
    active.sizeBytes += Buffer.byteLength(line, "utf8");
    return entry;
  }

  /** Reads up to maxEntries starting at fromIndex, crossing segment boundaries. */
  async read(fromIndex: number, maxEntries: number): Promise<Entry<T>[]> {
    const result: Entry<T>[] = [];
    for (let i = this.findSegment(fromIndex); i >= 0 && i < this.segments.length; i++) {
      const { entries } = await readSegment<T>(this.segments[i]!.path);
      for (const entry of entries) {
        if (entry.index < fromIndex) continue;
        result.push(entry);
        if (result.length === maxEntries) return result;
      }
    }
    return result;
  }

  /** Deletes closed segments whose entries are all below lowWaterMark. */
  async removeSegmentsBelow(lowWaterMark: number): Promise<number> {
    let removed = 0;
    while (this.segments.length > 1 && this.segments[0]!.lastIndex < lowWaterMark) {
      const [oldest] = this.segments.splice(0, 1);
      await unlink(oldest!.path);
      removed++;
    }
    return removed;
  }

  private roll(): Segment {
    const segment: Segment = {
      baseIndex: this.lastIndex + 1,
      lastIndex: this.lastIndex,
      sizeBytes: 0,
      path: join(this.dir, segmentName(this.lastIndex + 1)),
    };
    this.segments.push(segment);
    return segment;
  }

  private findSegment(index: number): number {
    let lo = 0;
    let hi = this.segments.length - 1;
    let found = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (this.segments[mid]!.baseIndex <= index) {
        found = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return found === -1 && this.segments.length > 0 ? 0 : found;
  }
}
```

Here the ledger appends transfers, a snapshot is taken at some point, and the cleaner then removes every segment the snapshot made redundant.

```typescript
interface Transfer {
  transferId: string;
  fromAccount: string;
  toAccount: string;
  amountCents: number;
}

declare function saveBalancesSnapshot(upToIndex: number): Promise<void>;

const ledgerLog = await SegmentedLog.open<Transfer>("/var/lib/ledger/log", 16 * 1024 * 1024);

await ledgerLog.append({ transferId: "t-1001", fromAccount: "acc-17", toAccount: "acc-42", amountCents: 12_500 });
await ledgerLog.append({ transferId: "t-1002", fromAccount: "acc-42", toAccount: "acc-08", amountCents: 3_000 });

// A follower that is behind asks for entries from its last known index.
const batch = await ledgerLog.read(1, 500);
console.log("sending " + batch.length + " entries to follower");

// After a snapshot covers everything up to lastIndex, older segments are redundant.
const snapshotIndex = ledgerLog.lastIndex;
await saveBalancesSnapshot(snapshotIndex);
const removed = await ledgerLog.removeSegmentsBelow(snapshotIndex + 1);
console.log("removed " + removed + " segments; log now starts at " + ledgerLog.firstIndex);
```

Notice that `removeSegmentsBelow` never touches the active segment, and never deletes a segment that still contains an entry at or above the mark. If the snapshot covered index 97,600 and the active segment started at 97,531, entries 97,531 to 97,600 stay on disk until that segment closes and a later cleanup removes it.

## When to use

- You run a [Write-Ahead Log](../write-ahead-log/) or [Replicated Log](../replicated-log/) that lives for longer than one checkpoint interval.
- You need to discard old log data regularly, by snapshot, retention time, or size limit.
- Readers (followers, consumers, recovery) must seek to arbitrary indexes efficiently.
- You want to ship, archive, or verify log data in independent, bounded chunks, for example uploading closed segments to object storage.
- Startup time matters, and you want recovery to inspect only the newest file.

## When to not use

- The log is short-lived and always small, such as a log that is fully replayed and deleted after each batch job. One file is simpler.
- You want to split data by key so that different writers and readers work independently. That is partitioning, as in [Fixed Partitions](../fixed-partitions/) or [Key-Range Partitions](../key-range-partitions/); each partition then has its own segmented log.
- You need to remove individual entries from the middle of the log, for example to forget one customer's data. Segmentation deletes ranges from the front; record-level removal needs log compaction (rewriting segments without obsolete keys) or encryption with deletable keys.
- You only need rotating text log files for application diagnostics. Standard [log rotation](https://en.wikipedia.org/wiki/Log_rotation) tools solve that without the indexing machinery.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Old data is removed by deleting files, which is cheap and atomic | More files to open, list, and manage |
| Recovery scans only the active segment | Cleanup granularity is a whole segment, so some redundant data lingers |
| Index lookup is a binary search over a short list | Reads that span segments must cross file boundaries |
| Closed segments are immutable, easy to copy, cache, and archive | Segment size is one more parameter to tune |
| Corruption is contained to one segment | Rolling adds a small pause and a directory update to the write path |

The central tension is segment size. Small segments make cleanup precise and recovery quick, but multiply file handles and lookups. Large segments keep file counts low but hold redundant data longer and make the active segment slower to scan at startup. A common starting point is somewhere between tens of megabytes and one gigabyte, chosen so that a day's cleanup removes a handful of files, not thousands. Add an age limit too, so a quiet log still rolls and its old data can eventually go.

## Implementation notes

- **Name segments by base index.** Zero-padded base indexes make the directory listing a complete, sorted map of the log with no separate metadata file to keep consistent.
- **Keep an offset index per segment.** Kafka stores a sparse index file next to each segment that maps some entry offsets to byte positions, so a reader can jump into the middle of a segment instead of scanning it.
- **Flush the directory when rolling.** Creating a new segment file changes the directory; on Linux, call `fsync` on the directory so the new file survives a crash.
- **Pre-allocate if you can.** Some systems create segment files at full size up front (PostgreSQL WAL files are a fixed size), which avoids file-system metadata updates on every append.
- **Never let the cleaner race the reader.** A follower may be reading a segment just as the cleaner deletes it. On POSIX systems an open file stays readable after unlinking, but a reader that opens by name after deletion will fail. Coordinate through the [Low-Water Mark](../low-water-mark/): readers below it must switch to a snapshot.
- **Test the boundaries.** Exercise reads that start exactly at a base index, at the last entry of a segment, and across several segments; crash immediately after a roll.

## Known uses

- Apache Kafka stores each partition as segment files named by base offset, controlled by settings such as `log.segment.bytes` and `log.roll.ms`, and deletes or compacts whole segments according to retention policy.
- PostgreSQL divides its WAL into fixed-size segment files, 16 MB by default, and recycles or removes them after checkpoints.
- Apache Cassandra's commit log is made of segments that are discarded once all the data they contain has been flushed to SSTables.
- etcd's write-ahead log is a sequence of files, and older files are released once a snapshot covers them.

## Related patterns

- [Write-Ahead Log](../write-ahead-log/): the log that segmentation makes manageable.
- [Low-Water Mark](../low-water-mark/): decides which segments are safe to delete.
- [High-Water Mark](../high-water-mark/): bounds what readers may see, typically inside the active segment.
- [Replicated Log](../replicated-log/): followers fetch from segmented logs and keep their own.
- [Snapshot](../snapshot-event-sourcing/): the checkpoint that makes old segments redundant.
- [Event Sourcing](../event-sourcing/): event stores often use segmented storage underneath.
- [Fixed Partitions](../fixed-partitions/): splits data by key across logs, which is a different axis from splitting one log by position.

## References and further reading

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Chapter "Segmented Log". <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, "Segmented Log", martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/segmented-log.html>
- Apache Kafka documentation, especially the sections on log configuration and the log implementation. <https://kafka.apache.org/documentation/>
- Jay Kreps, *I Heart Logs: Event Data, Stream Processing, and Data Integration*, O'Reilly, 2014.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, chapter 3 (log segments and compaction). <https://dataintensive.net/>
- PostgreSQL documentation, "WAL Configuration". <https://www.postgresql.org/docs/current/wal-configuration.html>
- Apache Cassandra documentation, "Storage Engine". <https://cassandra.apache.org/doc/latest/cassandra/architecture/storage-engine.html>
- etcd source code, the `wal` package. <https://github.com/etcd-io/etcd/tree/main/server/storage/wal>
