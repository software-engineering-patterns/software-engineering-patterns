---
title: Write-Behind Cache
slug: write-behind-cache
category: data
kind: pattern
summary: Acknowledge writes as soon as the cache holds them, and persist them to the system of record later in coalesced batches.
aliases:
  - Write-back cache
  - Lazy write
tags:
  - caching
  - performance
  - write-optimization
  - durability
related:
  - write-through-cache
  - read-through-cache
  - cache-aside
  - queue-based-load-leveling
  - backpressure
  - write-ahead-log
  - busy-database
---

# Write-Behind Cache

## Summary

A write-behind cache accepts a write, updates its in-memory copy, marks the entry dirty, and returns immediately. A background flusher later writes dirty entries to the system of record, usually in batches, and several updates to the same key collapse into one database write. You get very fast writes and much less database load, and you accept that a crash can lose the writes that were not yet flushed.

## Also known as

Write-back cache (the hardware term), lazy write. Operating systems call the same mechanism delayed write or writeback of dirty pages.

## Intent

Decouple the latency and volume of application writes from the capacity of the backing store, by absorbing writes in memory and persisting them asynchronously, coalesced and batched, while reads continue to see the latest value from the cache.

## Problem

A video streaming service lets viewers resume where they left off. Every player sends the current playback position every 10 seconds. With 400,000 concurrent viewers, that is 40,000 updates per second to a `playback_positions` table, almost all of them overwriting a row that was written 10 seconds earlier.

Writing each update straight to the database works in testing and falls over on a Friday night. The primary database spends its time on tiny single-row upserts, the write-ahead log grows quickly, replicas fall behind, and the queries that actually matter (sign-ups, payments) slow down. This is the [Busy Database](../busy-database/) anti-pattern caused by write volume rather than reads.

Look at what the business needs, though. If the service crashes and a viewer resumes 20 seconds earlier than where they stopped, nobody files a ticket. What matters is that the latest position is visible right away to the same viewer on another device, and that it eventually lands in durable storage. Writing 40,000 rows per second to get that is wasteful: most of those writes are overwritten before anyone reads them.

## Context and forces

- **Writes are frequent and repetitive.** The same keys are updated many times in a short window, so most intermediate values are worthless.
- **Write latency matters to the caller.** Clients should not wait on a database round-trip for each small update.
- **The store has limited write capacity.** Batched writes are far cheaper per row than individual ones.
- **Some data loss is acceptable, and bounded.** Losing the last few seconds of updates after a crash is tolerable for this data.
- **Reads must see the latest write.** The cache, not the database, is the freshest copy while writes are pending.
- **Failures in the store must not take down the writers.** A short database outage should be absorbed, within limits.

## Solution

Make the cache the first place a write lands. On `set`, update the cached value and record the key in a dirty set, the software version of a hardware cache's [dirty bit](https://en.wikipedia.org/wiki/Dirty_bit). A flusher runs on an interval, or when the dirty set grows large, takes a batch of dirty entries, and writes them to the system of record in one operation. Because the dirty set is keyed, multiple updates to a key between flushes collapse into the last one.

The participants are:

- **Client**: code that reads and writes values by key.
- **Write-behind cache**: holds current values and the dirty set, accepts writes, and serves reads.
- **Flusher**: a background task that drains dirty entries in batches, retries failures, and applies [Backpressure](../backpressure/) when the backlog grows.
- **Batch writer**: the adapter that persists a batch to the system of record idempotently.
- **System of record**: the durable store, which lags the cache by up to one flush interval plus any retry delay.

Write-behind is the asynchronous sibling of [Write-Through Cache](../write-through-cache/). Write-through acknowledges after the database commit, so it is durable and slower. Write-behind acknowledges after the cache update, so it is fast and only as durable as the cache until the flush. It is also different from [Queue-Based Load Leveling](../queue-based-load-leveling/), which buffers every request in a durable queue: a queue keeps every message, while write-behind deliberately discards intermediate values and keeps only the latest state per key.

## Structure

```mermaid
sequenceDiagram
    participant C as Client
    participant WB as Write-behind cache
    participant F as Flusher
    participant DB as System of record
    C->>WB: set(k1, v1)
    WB-->>C: ok (in memory, k1 dirty)
    C->>WB: set(k1, v2)
    WB-->>C: ok (k1 still dirty, now v2)
    C->>WB: get(k1)
    WB-->>C: v2
    Note over F: flush interval elapses
    F->>WB: take dirty batch
    WB-->>F: [k1 = v2, k7 = ...]
    F->>DB: batched upsert
    DB-->>F: ok
```

Writes return as soon as the cache is updated. Reads return the cached value, which is newer than the database while the key is dirty. The flusher sends only `v2` for `k1`; `v1` never reaches the database. If the batched write fails, the flusher puts the entries back as dirty, unless a newer write for the same key has arrived in the meantime.

## Example

This cache coalesces writes per key, flushes in bounded batches, backs off on store failures, pushes back on writers when the backlog is too large, and flushes on shutdown.

```typescript
export interface BatchWriter<V> {
  writeBatch(entries: ReadonlyArray<{ key: string; value: V }>): Promise<void>;
}

export interface WriteBehindOptions {
  flushIntervalMs: number;
  maxBatchSize: number;
  maxDirtyEntries: number; // backlog limit before writers are pushed back
  maxRetryDelayMs: number;
  onFlushError?: (error: unknown, consecutiveFailures: number) => void;
}

export class WriteBehindBacklogFullError extends Error {
  constructor(readonly dirtyEntries: number) {
    super(`Write-behind backlog full (${dirtyEntries} unflushed entries)`);
    this.name = "WriteBehindBacklogFullError";
  }
}

export class WriteBehindCache<V> {
  private readonly values = new Map<string, V>();
  private readonly dirty = new Map<string, V>();
  private flushing: Promise<void> | undefined;
  private timer: ReturnType<typeof setInterval> | undefined;
  private consecutiveFailures = 0;
  private nextAttemptAt = 0;

  constructor(
    private readonly writer: BatchWriter<V>,
    private readonly options: WriteBehindOptions,
  ) {}

  start(): void {
    this.timer = setInterval(() => {
      if (Date.now() >= this.nextAttemptAt) void this.flush();
    }, this.options.flushIntervalMs);
  }

  get(key: string): V | undefined {
    return this.values.get(key);
  }

  async set(key: string, value: V): Promise<void> {
    if (!this.dirty.has(key) && this.dirty.size >= this.options.maxDirtyEntries) {
      await this.flush();
      if (this.dirty.size >= this.options.maxDirtyEntries) {
        throw new WriteBehindBacklogFullError(this.dirty.size);
      }
    }
    this.values.set(key, value);
    this.dirty.set(key, value); // coalesces: only the latest value per key is kept
  }

  get pendingWrites(): number {
    return this.dirty.size;
  }

  flush(): Promise<void> {
    this.flushing ??= this.drain().finally(() => {
      this.flushing = undefined;
    });
    return this.flushing;
  }

  async close(): Promise<void> {
    if (this.timer) clearInterval(this.timer);
    this.nextAttemptAt = 0;
    await this.flush();
    if (this.dirty.size > 0) {
      throw new Error(`${this.dirty.size} writes were not persisted before shutdown`);
    }
  }

  private async drain(): Promise<void> {
    while (this.dirty.size > 0) {
      const batch: { key: string; value: V }[] = [];
      for (const [key, value] of this.dirty) {
        batch.push({ key, value });
        this.dirty.delete(key);
        if (batch.length >= this.options.maxBatchSize) break;
      }
      try {
        await this.writer.writeBatch(batch);
        this.consecutiveFailures = 0;
      } catch (error) {
        this.consecutiveFailures++;
        for (const { key, value } of batch) {
          if (!this.dirty.has(key)) this.dirty.set(key, value); // a newer write wins
        }
        const delay = Math.min(
          this.options.maxRetryDelayMs,
          this.options.flushIntervalMs * 2 ** this.consecutiveFailures,
        );
        this.nextAttemptAt = Date.now() + delay;
        this.options.onFlushError?.(error, this.consecutiveFailures);
        return;
      }
    }
  }
}
```

The batch writer turns a batch into one upsert. The `WHERE` clause makes it safe to replay a batch or to receive batches out of order, because an older position never overwrites a newer one.

```typescript
interface PlaybackPosition {
  profileId: string;
  titleId: string;
  positionSeconds: number;
  recordedAt: Date;
}

interface Sql {
  execute(text: string, params: unknown[]): Promise<void>;
}

class PlaybackPositionWriter implements BatchWriter<PlaybackPosition> {
  constructor(private readonly sql: Sql) {}

  async writeBatch(entries: ReadonlyArray<{ key: string; value: PlaybackPosition }>): Promise<void> {
    const rows = entries.map((e) => e.value);
    await this.sql.execute(
      `INSERT INTO playback_positions (profile_id, title_id, position_seconds, recorded_at)
       SELECT * FROM UNNEST($1::text[], $2::text[], $3::int[], $4::timestamptz[])
       ON CONFLICT (profile_id, title_id) DO UPDATE
         SET position_seconds = EXCLUDED.position_seconds, recorded_at = EXCLUDED.recorded_at
       WHERE playback_positions.recorded_at < EXCLUDED.recorded_at`,
      [
        rows.map((r) => r.profileId),
        rows.map((r) => r.titleId),
        rows.map((r) => r.positionSeconds),
        rows.map((r) => r.recordedAt),
      ],
    );
  }
}

declare const sql: Sql;

const positions = new WriteBehindCache<PlaybackPosition>(new PlaybackPositionWriter(sql), {
  flushIntervalMs: 2_000,
  maxBatchSize: 5_000,
  maxDirtyEntries: 200_000,
  maxRetryDelayMs: 30_000,
  onFlushError: (error, failures) => console.error(`playback flush failed (${failures}x)`, error),
});
positions.start();

export async function recordHeartbeat(profileId: string, titleId: string, positionSeconds: number) {
  await positions.set(`${profileId}:${titleId}`, {
    profileId,
    titleId,
    positionSeconds,
    recordedAt: new Date(),
  });
}

export function resumePosition(profileId: string, titleId: string): number | undefined {
  return positions.get(`${profileId}:${titleId}`)?.positionSeconds;
}

export async function shutdown() {
  await positions.close(); // call from the SIGTERM handler before exiting
}
```

With a 2-second flush interval and heartbeats every 10 seconds, the database sees roughly one batched statement every 2 seconds per instance instead of thousands of single-row writes per second. The in-memory `values` map here is unbounded for brevity; in production you would bound it and fall back to the database for misses, as a [Read-Through Cache](../read-through-cache/) does.

## When to use

- Writes are high volume and repeatedly hit the same keys: counters, positions, presence, session state, game state, sensor readings where only the latest matters.
- Losing a bounded window of recent writes after a crash is acceptable to the business, and you can say how big that window is.
- The backing store is the bottleneck, and batching would cut its load substantially.
- Write latency is visible to users or to a tight upstream loop, and a database round-trip per write is too slow.
- You can route all writes for a key to one cache owner, so there is one authoritative pending value per key.

## When to not use

- The data is financial, legal, or otherwise must never be lost once acknowledged. Use [Write-Through Cache](../write-through-cache/) or write to the database directly.
- Every intermediate value matters (audit trails, event histories, orders). Coalescing would throw them away; use a durable queue or an append-only log.
- Several independent processes write the same keys without coordination. Each would hold its own dirty copy, and the last flush would win arbitrarily.
- Other systems read the database directly and need current data. They will see values that lag by a flush interval or more.
- The write volume is modest. You would add data-loss risk and operational complexity for little gain.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Writes complete at memory speed | Acknowledged writes can be lost if the process or cache node dies before flushing |
| Coalescing removes redundant writes entirely | The database lags the cache, so direct database readers see stale data |
| Batching cuts per-row cost on the store dramatically | Failure handling, retries, ordering, and shutdown flushing are easy to get wrong |
| Absorbs short store outages without failing writers | A long outage grows the backlog until backpressure has to reject writes |
| Smooths bursty write load into steady batches | Harder to reason about: "saved" no longer means "durable" |

The central tension is durability against throughput. Every second you wait before flushing gives more coalescing and bigger batches, and widens the window of writes you can lose. Make that window an explicit, documented number agreed with the people who own the data, pick the flush interval from it, and measure it in production through the age of the oldest dirty entry. If nobody can agree on an acceptable loss window, you do not want write-behind.

## Implementation notes

- **Make flushes idempotent and order-safe.** Retries replay batches, and batches from a failover can arrive late. Conditional upserts on a timestamp or version handle both.
- **Bound the backlog.** Without a limit, a database outage turns into an out-of-memory crash, which loses everything. Push back on writers or shed load instead.
- **Flush on shutdown.** Hook `close` into your termination signal handler, and give the orchestrator a grace period longer than a worst-case flush.
- **Own each key in one place.** Partition keys across instances with [Consistent Hashing](../consistent-hashing/) or sticky routing, or use a distributed cache product that provides write-behind with replicated dirty entries.
- **Reduce the loss window when it matters.** Replicating dirty entries to a second node, or appending them to a local [Write-Ahead Log](../write-ahead-log/) before acknowledging, trades back some latency for durability.
- **Monitor lag.** Export the dirty count, the age of the oldest dirty entry, batch latency, and consecutive failures. Alert on age, not only on errors.
- **Test the crash case.** Kill the process between writes and flushes in a test environment and confirm the loss matches what you promised.

## Known uses

- Operating system page caches: Linux keeps modified file pages dirty in memory and writes them back to disk later, unless an application forces a flush with `fsync`.
- CPU caches commonly use write-back policies, writing a modified line to main memory only on eviction.
- Ehcache offers write-behind with configurable batching and coalescing of writes on top of a `CacheLoaderWriter`.
- Hazelcast `MapStore` supports write-behind mode with a configurable write delay, batch size, and coalescing.
- Disk controllers and storage arrays with battery-backed write caches acknowledge writes before they reach the platters.

## Related patterns

- [Write-Through Cache](../write-through-cache/): the synchronous alternative; durable on acknowledgment, slower per write.
- [Read-Through Cache](../read-through-cache/): the read-side companion that loads misses from the store.
- [Cache-Aside](../cache-aside/): application-managed caching that writes the database directly and leaves the cache to follow.
- [Queue-Based Load Leveling](../queue-based-load-leveling/): buffers every request durably rather than coalescing state per key.
- [Backpressure](../backpressure/): what the cache must apply when the backlog outgrows the store's capacity.
- [Write-Ahead Log](../write-ahead-log/): a way to shrink the loss window by logging writes durably before acknowledging them.
- [Busy Database](../busy-database/): the anti-pattern that write-behind often relieves.

## References and further reading

- Wikipedia, "Cache (computing)", section on writing policies (write-through and write-back). <https://en.wikipedia.org/wiki/Cache_(computing)>
- Ehcache 3.10 documentation, "Cache Loaders and Writers", including write-behind configuration. <https://www.ehcache.org/documentation/3.10/writers.html>
- Hazelcast documentation, "Working with External Data" (MapStore read-through, write-through, and write-behind). <https://docs.hazelcast.com/hazelcast/latest/mapstore/working-with-external-data>
- Microsoft, "Caching guidance", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/best-practices/caching>
- Amazon Web Services, "Caching Best Practices". <https://aws.amazon.com/caching/best-practices/>
- John L. Hennessy and David A. Patterson, *Computer Architecture: A Quantitative Approach*, Morgan Kaufmann. Covers write-back caches and dirty bits.
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. <https://dataintensive.net/>
- Wikipedia, "Page cache". <https://en.wikipedia.org/wiki/Page_cache>
- Wikipedia, "Dirty bit". <https://en.wikipedia.org/wiki/Dirty_bit>
