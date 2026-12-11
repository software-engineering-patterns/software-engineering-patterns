---
title: Write-Ahead Log
slug: write-ahead-log
category: distributed-systems
kind: pattern
summary: Record every state change durably in an append-only log before applying it, so a crashed process can rebuild its state by replaying the log.
aliases:
  - WAL
  - Commit Log
  - Redo Log
tags:
  - durability
  - storage
  - recovery
  - distributed-systems
related:
  - segmented-log
  - low-water-mark
  - high-water-mark
  - replicated-log
  - event-sourcing
  - snapshot-event-sourcing
  - change-data-capture
  - leader-and-followers
---

# Write-Ahead Log

## Summary

A write-ahead log (WAL) is an append-only file where a server records each change it intends to make, and forces that record to stable storage, before it touches its main data structures. If the process crashes, it reads the log on restart and replays the changes to reach the same state it had promised to callers. Almost every database, message broker, and consensus system you rely on is built on one.

## Also known as

WAL, Commit Log (the name used by Apache Cassandra and, loosely, by Apache Kafka), Redo Log (the name used by MySQL's InnoDB storage engine), and Journal (in file systems).

## Intent

Guarantee [durability](https://en.wikipedia.org/wiki/Durability_(database_systems)) without paying the cost of writing complex data structures to disk on every change: make one cheap sequential append durable, acknowledge the client, and update the expensive structures later, knowing they can always be rebuilt from the log.

## Problem

Picture an inventory service that keeps stock levels in an in-memory map, because reservations must be fast. A customer reserves the last three units of a popular kettle. The service updates the map, answers "reserved", and a second later the machine loses power. On restart the map is gone. If the service had been periodically writing the map to disk, it now holds a copy from 30 seconds ago, which says the kettles are still available. You will sell them twice.

The obvious fix, writing the whole map (or a B-tree page, or an index) to disk after each change, is slow and still unsafe. Data structures on disk span many blocks, and a crash halfway through a multi-block update leaves a torn, half-old, half-new structure that may not even parse. Random writes to scattered pages are also far slower than sequential writes, on spinning disks and SSDs alike.

So you need two things that pull in opposite directions: every acknowledged change must survive a crash, and the main data structure must be updated lazily and in bulk. The write-ahead log reconciles them.

## Context and forces

- **Acknowledged means durable.** Once you tell a caller "done", a crash must not undo it. That requires a successful [fsync](https://en.wikipedia.org/wiki/Sync_(Unix)) (or an equivalent flush) before the reply.
- **Sequential writes are cheap; random writes are not.** Appending to the end of one file is the fastest durable write a storage device offers.
- **Crashes happen at the worst moment.** A power cut can interrupt a write midway, leaving a partial record at the end of a file.
- **Recovery time matters.** A log that grows forever takes forever to replay.
- **Order matters.** Replaying "reserve 3" before "set stock to 10" gives a different answer than the reverse. The log must preserve the order in which changes were accepted.
- **Throughput matters too.** Calling fsync once per request can cap you at a few hundred or a few thousand writes per second, depending on the device.

## Solution

Before changing state, serialize the change as a log entry, append it to the end of a single file, and flush that file to stable storage. Only after the flush succeeds do you apply the change to the in-memory state (or to the on-disk pages) and reply. On startup, read the log from the beginning, apply every complete entry in order, and discard any incomplete entry at the tail, since it was never acknowledged.

The participants are:

- **Log entry**: a self-contained description of one change, with a monotonically increasing index (sometimes called a log sequence number, or LSN) and a checksum so recovery can detect a torn write.
- **Log writer**: appends entries in order, flushes them, and assigns indexes. Exactly one writer per log, so the order on disk is the order of acceptance.
- **State machine**: the in-memory map, B-tree, or index that the log protects. It must apply entries deterministically: the same entries in the same order always yield the same state.
- **Recovery reader**: on restart, scans the log, verifies checksums, replays valid entries into the state machine, and truncates the corrupt tail.
- **Checkpoint**: a periodic snapshot of the state machine, tagged with the last log index it includes, so that recovery can start from the snapshot instead of the beginning of time.

The log is the source of truth for the server's recent history; the data structures are a cache of the log's effect. That inversion is the core of the pattern, and it is the same insight that makes [Event Sourcing](../event-sourcing/) work at the application level.

## Structure

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Inventory server
    participant W as Write-ahead log
    participant D as Disk
    participant M as In-memory state
    C->>S: reserve(sku, 3)
    S->>S: validate against current state
    S->>W: append entry #42
    W->>D: write + fsync
    D-->>W: durable
    S->>M: apply entry #42
    S-->>C: reserved
    Note over S,D: After a crash: read log, verify checksums, replay entries 1..42 into M
```

The server validates the request against the current state, but it does not mutate that state yet. It appends the entry and waits for the flush. Only then does it apply the change and reply. If the crash happens before the flush, the client never received an answer and the entry is either absent or torn; recovery drops it. If the crash happens after the flush, recovery replays the entry and the state matches what the client was told.

## Example

The log below frames each entry as a 4-byte length, a 4-byte [cyclic redundancy check](https://en.wikipedia.org/wiki/Cyclic_redundancy_check) (CRC-32), and a JSON payload. Recovery stops at the first frame that is incomplete or fails its checksum and truncates the file there. Appends are serialized through a promise chain so that index order and file order always match.

```typescript
import { open, readFile, truncate, type FileHandle } from "node:fs/promises";

export type InventoryCommand =
  | { type: "set-stock"; sku: string; quantity: number }
  | { type: "reserve"; sku: string; orderId: string; quantity: number };

export interface LogEntry {
  index: number;
  command: InventoryCommand;
}

const HEADER_BYTES = 8;

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export class WriteAheadLog {
  private tail: Promise<unknown> = Promise.resolve();

  private constructor(private readonly handle: FileHandle, private nextIndex: number) {}

  /** Replays every valid entry through apply, drops a torn tail, and opens for appending. */
  static async open(path: string, apply: (entry: LogEntry) => void): Promise<WriteAheadLog> {
    let data: Buffer;
    try {
      data = await readFile(path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
      data = Buffer.alloc(0);
    }

    let offset = 0;
    let nextIndex = 1;
    while (offset + HEADER_BYTES <= data.length) {
      const length = data.readUInt32BE(offset);
      const checksum = data.readUInt32BE(offset + 4);
      const end = offset + HEADER_BYTES + length;
      if (end > data.length) break; // partial write at the tail
      const payload = data.subarray(offset + HEADER_BYTES, end);
      if (crc32(payload) !== checksum) break; // torn or corrupt entry
      const entry = JSON.parse(payload.toString("utf8")) as LogEntry;
      apply(entry);
      nextIndex = entry.index + 1;
      offset = end;
    }
    if (offset < data.length) await truncate(path, offset);

    const handle = await open(path, "a");
    return new WriteAheadLog(handle, nextIndex);
  }

  /** Resolves only after the entry is on stable storage. */
  append(command: InventoryCommand): Promise<LogEntry> {
    const result = this.tail.then(async () => {
      const entry: LogEntry = { index: this.nextIndex, command };
      const payload = Buffer.from(JSON.stringify(entry), "utf8");
      const header = Buffer.alloc(HEADER_BYTES);
      header.writeUInt32BE(payload.length, 0);
      header.writeUInt32BE(crc32(payload), 4);
      await this.handle.write(Buffer.concat([header, payload]));
      await this.handle.datasync();
      this.nextIndex++;
      return entry;
    });
    this.tail = result.catch(() => undefined);
    return result;
  }

  close(): Promise<void> {
    return this.handle.close();
  }
}
```

The inventory store owns the state and never mutates it without going through the log. Note that the apply function is used both at recovery and during normal operation, which is what guarantees the replayed state equals the live state.

```typescript
export class InsufficientStockError extends Error {
  constructor(readonly sku: string, readonly available: number) {
    super("Only " + available + " units of " + sku + " available");
    this.name = "InsufficientStockError";
  }
}

export class InventoryStore {
  private readonly stock = new Map<string, number>();
  private readonly reservations = new Set<string>();
  private log!: WriteAheadLog;

  static async open(logPath: string): Promise<InventoryStore> {
    const store = new InventoryStore();
    store.log = await WriteAheadLog.open(logPath, (entry) => store.apply(entry.command));
    return store;
  }

  available(sku: string): number {
    return this.stock.get(sku) ?? 0;
  }

  async setStock(sku: string, quantity: number): Promise<void> {
    const entry = await this.log.append({ type: "set-stock", sku, quantity });
    this.apply(entry.command);
  }

  async reserve(sku: string, orderId: string, quantity: number): Promise<void> {
    if (this.reservations.has(orderId)) return; // already reserved: idempotent
    const available = this.available(sku);
    if (available < quantity) throw new InsufficientStockError(sku, available);
    const entry = await this.log.append({ type: "reserve", sku, orderId, quantity });
    this.apply(entry.command);
  }

  private apply(command: InventoryCommand): void {
    switch (command.type) {
      case "set-stock":
        this.stock.set(command.sku, command.quantity);
        break;
      case "reserve":
        this.stock.set(command.sku, this.available(command.sku) - command.quantity);
        this.reservations.add(command.orderId);
        break;
    }
  }

  close(): Promise<void> {
    return this.log.close();
  }
}

// Usage
const store = await InventoryStore.open("/var/lib/inventory/wal.log");
await store.setStock("KETTLE-01", 3);
await store.reserve("KETTLE-01", "order-9001", 3);
console.log(store.available("KETTLE-01")); // 0, and still 0 after a crash and restart
await store.close();
```

There is one subtle gap: `reserve` validates before the append completes, so two concurrent reservations for the same kettle could both pass validation. Real systems close that gap by running all commands through a single queue (see [Singular Update Queue](../singular-update-queue/)) or by validating again inside `apply` and recording a rejection entry.

## When to use

- You keep state in memory or in complex on-disk structures and must not lose acknowledged changes after a crash.
- You build a storage engine, a message broker, a coordination service, or any server whose clients rely on "acknowledged means durable".
- You replicate state between nodes: the log becomes the unit of replication in [Leader and Followers](../leader-and-followers/) and [Replicated Log](../replicated-log/).
- You want to feed downstream consumers with an ordered stream of changes, as [Change Data Capture](../change-data-capture/) does by reading a database's log.
- Writes are frequent and small, and you want to batch the expensive work of updating indexes or pages.

## When to not use

- Your state already lives in a database that provides transactions. The database has a WAL; adding your own on top only doubles the writes.
- The data is a disposable cache you can rebuild from a source of truth. Durability you do not need is latency you pay for nothing.
- Changes are rare and the state is tiny. Writing a new file and atomically renaming it over the old one is simpler.
- You actually want a business-level history of domain facts that you query and project. That is [Event Sourcing](../event-sourcing/): the WAL is a private, low-level mechanism that is truncated after checkpoints, while an event store is a permanent, public record.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Acknowledged changes survive crashes | Every write waits for a flush, which adds latency |
| Sequential appends are the fastest durable write available | The log grows without bound unless you checkpoint and clean up |
| Torn writes are detectable and harmless | Recovery time grows with the amount of log since the last checkpoint |
| Main data structures can be updated lazily and in bulk | Every change is written at least twice (log and data) |
| The log doubles as a replication and change-feed stream | Deterministic replay constrains how you write state-changing code |

The central tension is between durability and latency. Flushing on every append makes each write as safe as possible and as slow as the device allows. Flushing less often, or acknowledging before the flush, raises throughput but opens a window in which acknowledged writes can be lost. Most production systems resolve it with group commit: many concurrent appends share one flush, so latency per request stays at roughly one flush while throughput scales with concurrency. Decide explicitly which window of loss, if any, your callers can tolerate, and document it.

## Implementation notes

- **Flush means flush.** On Linux, `fdatasync` is usually enough for an append-only file opened in append mode, but the directory entry also needs an `fsync` the first time you create the file. Some disks and virtual machines acknowledge flushes they have not performed; test on the hardware you deploy to.
- **Group commit.** Collect appends for a few hundred microseconds, write them in one call, flush once, then resolve all their promises. This is the single biggest throughput win.
- **Checksum every entry.** Without a checksum you cannot tell a torn tail from valid data, and replaying garbage is worse than losing it.
- **Checkpoint and clean up.** Take periodic snapshots of the state, record the log index they cover, and delete older log data. Use a [Segmented Log](../segmented-log/) so cleanup deletes whole files, and a [Low-Water Mark](../low-water-mark/) to decide what is safe to delete. The catalog's [Snapshot](../snapshot-event-sourcing/) entry covers the same idea for event-sourced aggregates.
- **Idempotent apply.** If a crash can occur between applying an entry and recording that you applied it, replay may apply it twice. Make entries idempotent or track the last applied index alongside the state.
- **Redo versus undo.** The example is a redo log: entries describe new values. Databases built on the ARIES design also log undo information so that uncommitted transactions can be rolled back after a crash.
- **Test crashes, not just code.** Kill the process at random points in a loop, restart, and compare the recovered state to the acknowledged operations. Truncate the log file at random byte offsets to exercise torn-tail handling.

## Known uses

- PostgreSQL writes every change to its WAL before modifying data pages, and streams the same WAL to replicas.
- SQLite offers a WAL journal mode in which changes are appended to a separate file and checkpointed into the database later.
- MySQL's InnoDB storage engine uses a redo log for crash recovery.
- Apache Cassandra appends every write to a commit log before updating the in-memory memtable.
- etcd persists Raft log entries in a write-ahead log before applying them to its key-value store.
- Apache Kafka takes the idea furthest: its partition log is both the durable record and the data that consumers read.
- Journaling file systems such as ext4 and NTFS record metadata changes in a journal before applying them.

## Related patterns

- [Segmented Log](../segmented-log/): splits the WAL into files so old portions can be deleted cheaply.
- [Low-Water Mark](../low-water-mark/): marks the point below which WAL entries are no longer needed.
- [High-Water Mark](../high-water-mark/): marks the point up to which replicated WAL entries are committed.
- [Replicated Log](../replicated-log/): a WAL copied to a group of nodes and kept consistent by consensus.
- [Leader and Followers](../leader-and-followers/): the leader's WAL is the stream followers copy.
- [Event Sourcing](../event-sourcing/): the application-level cousin, where the log of domain events is the permanent source of truth.
- [Change Data Capture](../change-data-capture/): reads a database's WAL to publish changes to other systems.
- [Snapshot](../snapshot-event-sourcing/): the checkpoint that lets recovery skip most of the log.

## References and further reading

- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Chapter "Write-Ahead Log". <https://www.informit.com/store/patterns-of-distributed-systems-9780138221980>
- Unmesh Joshi, "Write-Ahead Log", martinfowler.com. <https://martinfowler.com/articles/patterns-of-distributed-systems/write-ahead-log.html>
- C. Mohan, Don Haderle, Bruce Lindsay, Hamid Pirahesh, and Peter Schwarz, "ARIES: A Transaction Recovery Method Supporting Fine-Granularity Locking and Partial Rollbacks Using Write-Ahead Logging", *ACM Transactions on Database Systems* 17(1), 1992. <https://doi.org/10.1145/128765.128770>
- Jim Gray and Andreas Reuter, *Transaction Processing: Concepts and Techniques*, Morgan Kaufmann, 1993.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017, chapters 3 and 5. <https://dataintensive.net/>
- Jay Kreps, "The Log: What every software engineer should know about real-time data's unifying abstraction", LinkedIn Engineering blog, 2013.
- PostgreSQL documentation, "Write-Ahead Logging (WAL)". <https://www.postgresql.org/docs/current/wal-intro.html>
- SQLite documentation, "Write-Ahead Logging". <https://www.sqlite.org/wal.html>
- Wikipedia, "Write-ahead logging". <https://en.wikipedia.org/wiki/Write-ahead_logging>
