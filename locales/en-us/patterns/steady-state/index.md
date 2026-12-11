---
title: Steady State
slug: steady-state
category: resilience
kind: pattern
summary: For every mechanism that accumulates a resource, such as data, logs, cache entries, or files, build a matching mechanism that recycles it, so the system can run indefinitely without human cleanup.
aliases:
  - Self-Cleaning System
tags:
  - stability
  - operations
  - data-retention
  - capacity
related:
  - static-stability
  - bulkhead
  - health-endpoint-monitoring
  - cache-aside
  - load-shedding
  - watchdog-timer
  - idempotency-key
---

# Steady State

## Summary

Steady State is the discipline of making sure a system can run for months without anyone logging in to tidy it up. Every resource that grows over time, such as database rows, log files, cache entries, temporary files, queues, and sessions, gets a matching automatic mechanism that removes or recycles it at the rate it accumulates. Michael Nygard named the pattern in *Release It!*, alongside Circuit Breaker and Bulkhead, as one of the core stability patterns.

## Also known as

There is no widely used alternative name. Teams often describe the practice in terms of its parts: retention policies, data purging, log rotation, bounded caches, and time to live (TTL).

## Intent

Keep resource consumption flat over time, so that a system that is healthy today is still healthy after a year of uptime, and so that operators do not need to intervene by hand to stop it from filling up.

## Problem

An order service has run smoothly for eight months. At 03:12 on a Saturday it stops accepting orders. The database volume is full.

The postmortem finds three slow leaks that nobody planned for. The `idempotency_keys` table, which records every request key so that client retries are safe, has 410 million rows, all but the last day's worth useless. The application writes a debug log line per request to local disk and nothing ever deletes the files. And an in-process map caches customer profiles "for speed" with no size limit, so the process's memory grows a little each day until the container is killed and restarted, which everyone had assumed was a mysterious platform issue.

None of these were bugs in the usual sense. Each feature worked as designed. What was missing was the second half of each design: the part that takes away what the first half adds. Until now, the gap was covered by people. Someone used to SSH in and delete old logs every few weeks, until they moved teams.

Nygard makes a further point here: every manual intervention on a production server is a risk. A tired operator running `rm` in the wrong directory at 3 a.m. causes outages too. A system that needs regular human cleanup is fragile twice over.

## Context and forces

- **Accumulation is invisible at first.** A table that grows by 1 GB a week looks fine in every test and every review, and only fails in production months later.
- **Tests run for minutes, production runs for months.** Load tests rarely run long enough to expose slow growth.
- **Data often has business value or legal obligations.** You cannot simply delete everything old; some records must be kept, and some must be deleted by law.
- **Cleanup has its own cost.** Deleting 400 million rows at once locks tables and saturates disks, so purging must be incremental.
- **Unbounded caches feel like free performance.** Until they become a [memory leak](https://en.wikipedia.org/wiki/Memory_leak) with good intentions.
- **People are a poor recycling mechanism.** Manual cleanup is forgotten, inconsistent, and risky on production systems.

## Solution

Inventory every resource the system accumulates, and for each one, decide how and when it is recycled. Then implement that recycling as part of the application or platform, running automatically and continuously, with its own monitoring.

The usual accumulators and their counterparts:

- **Database records**: purge or archive by age with an application-owned job, a TTL index, or partitioning that lets you drop whole time ranges at once.
- **Log files**: rotate by size and age, cap total disk use, and ship logs off the host to a central store with its own retention policy. See [log rotation](https://en.wikipedia.org/wiki/Log_rotation).
- **In-memory caches**: bound them by entry count or memory size, and give entries a time to live.
- **Sessions, tokens, locks, and leases**: give every one an expiry, so abandoned ones disappear on their own.
- **Temporary files and uploads**: clean them up in a `finally` block and run a sweeper for anything left behind by crashes.
- **Queues and dead-letter queues**: set message retention, and alert on age so that nothing waits forever.

The participants are:

- **Accumulator**: any feature that creates durable or long-lived state.
- **Recycler**: the job, policy, or data structure that removes that state at a matching rate.
- **Retention policy**: a written rule for how long each kind of data is kept, agreed with the business and legal teams.
- **Monitor**: metrics and alerts that show whether the recycler keeps up, such as table size, oldest row age, disk use, and cache size.

The key test is a simple question for each resource: "If this system ran for a year without anyone touching it, would this keep growing?" If the answer is yes, the design is not finished.

Nygard's advice also includes a cultural rule: purge data with application logic rather than ad hoc scripts. The application knows which rows are safe to delete, which ones other records still reference, and which deletions must cascade. A DBA's one-off `DELETE` does not.

## Structure

```mermaid
flowchart LR
    subgraph App[Order service]
        W[Request handlers] -->|insert| T[(idempotency_keys)]
        W -->|append| L[Local log files]
        W -->|put| C[Profile cache]
        J[Janitor scheduler] -->|batched DELETE by age| T
        C -->|LRU + TTL eviction| C
    end
    L -->|rotate and ship| S[(Central log store with retention)]
    J -->|rows purged, oldest row age| M[Metrics and alerts]
    C -->|size, evictions| M
```

Request handlers add rows, log lines, and cache entries. Each of those flows has a counterpart: a janitor job that deletes expired rows in small batches, a cache that evicts by size and age, and a log pipeline that rotates local files and ships them to a store with its own retention. Every recycler reports to metrics, so a recycler that silently stops working shows up as a growing number on a dashboard before it becomes an outage.

## Example

This TypeScript example shows two recyclers for the order service: a bounded cache with TTL for in-process data, and a janitor that runs batched purge jobs without overlapping and reports what it did. Log rotation is left to the platform, as described after the code.

```typescript
export class BoundedTtlCache<K, V> {
  private readonly entries = new Map<K, { value: V; expiresAt: number }>();

  constructor(
    private readonly maxEntries: number,
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  get(key: K): V | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= this.now()) {
      this.entries.delete(key);
      return undefined;
    }
    this.entries.delete(key); // re-insert to mark as most recently used
    this.entries.set(key, entry);
    return entry.value;
  }

  set(key: K, value: V): void {
    this.entries.delete(key);
    this.entries.set(key, { value, expiresAt: this.now() + this.ttlMs });
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next();
      if (oldest.done) break;
      this.entries.delete(oldest.value);
    }
  }

  get size(): number {
    return this.entries.size;
  }
}

export interface Sweeper {
  name: string;
  intervalMs: number;
  sweep(signal: AbortSignal): Promise<number>; // returns items recycled
}

export class Janitor {
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly controller = new AbortController();

  constructor(
    private readonly sweepers: readonly Sweeper[],
    private readonly report: (name: string, recycled: number, error?: unknown) => void,
  ) {}

  start(): void {
    for (const sweeper of this.sweepers) this.schedule(sweeper, Math.random() * sweeper.intervalMs);
  }

  stop(): void {
    this.controller.abort();
    for (const timer of this.timers.values()) clearTimeout(timer);
  }

  private schedule(sweeper: Sweeper, delayMs: number): void {
    if (this.controller.signal.aborted) return;
    const timer = setTimeout(async () => {
      try {
        const recycled = await sweeper.sweep(this.controller.signal);
        this.report(sweeper.name, recycled);
      } catch (error) {
        this.report(sweeper.name, 0, error);
      } finally {
        this.schedule(sweeper, sweeper.intervalMs); // next run starts after this one ends
      }
    }, delayMs);
    this.timers.set(sweeper.name, timer);
  }
}
```

Now the order service wires them up. The purge deletes expired idempotency keys in batches of 5,000 with a pause between batches, so the database never sees one enormous transaction, and it stops early when the service shuts down.

```typescript
interface Db {
  query(sql: string, params?: unknown[]): Promise<{ rowCount: number }>;
}

interface CustomerProfile { customerId: string; tier: "standard" | "gold"; defaultAddressId: string }

declare const db: Db;
declare const metrics: { gauge(name: string, value: number): void; count(name: string, value: number): void };

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const profileCache = new BoundedTtlCache<string, CustomerProfile>(50_000, 10 * 60_000);

const purgeIdempotencyKeys: Sweeper = {
  name: "idempotency-keys",
  intervalMs: 5 * 60_000,
  async sweep(signal) {
    const batchSize = 5_000;
    let total = 0;
    while (!signal.aborted) {
      const { rowCount } = await db.query(
        `DELETE FROM idempotency_keys
          WHERE id IN (
            SELECT id FROM idempotency_keys
            WHERE created_at < now() - interval '48 hours'
            ORDER BY created_at
            LIMIT $1)`,
        [batchSize],
      );
      total += rowCount;
      if (rowCount < batchSize) break;
      await sleep(250); // let replication and other queries catch up
    }
    return total;
  },
};

const abandonedCarts: Sweeper = {
  name: "abandoned-carts",
  intervalMs: 60 * 60_000,
  async sweep() {
    // Archive first, then delete: carts feed a marketing report kept for 90 days.
    await db.query(`INSERT INTO cart_archive SELECT * FROM carts WHERE updated_at < now() - interval '30 days' ON CONFLICT DO NOTHING`);
    const { rowCount } = await db.query(`DELETE FROM carts WHERE updated_at < now() - interval '30 days'`);
    return rowCount;
  },
};

const janitor = new Janitor([purgeIdempotencyKeys, abandonedCarts], (name, recycled, error) => {
  metrics.count(`janitor.${name}.recycled`, recycled);
  if (error) console.error(`janitor ${name} failed`, error);
});

janitor.start();
setInterval(() => metrics.gauge("profile_cache.size", profileCache.size), 30_000).unref();
process.once("SIGTERM", () => janitor.stop());
```

Logs are handled outside the code. The service writes to standard output, and the container runtime caps local log files (for example, Docker's `json-file` driver with `max-size` and `max-file` options), while a log shipper forwards them to a central store with a 30-day retention policy. On a traditional host, `logrotate` or the systemd journal's size limits play the same role. Whatever the mechanism, it is configured once, in code or configuration under version control, not remembered by a person.

## When to use

- Any long-running service or data store. In practice, this is a default, not an option.
- Features that record history: audit trails, idempotency keys, event logs, notifications, sessions.
- In-process caches and memoization tables, which need size and age limits from day one.
- Systems that write files locally: logs, uploads, exports, temporary working files.
- Systems that must comply with data-protection rules, where deleting data on time is a legal requirement as well as an operational one.

## When to not use

- Short-lived processes, such as a batch job or a serverless function invocation, where the runtime discards everything at the end. Their external outputs still need retention, though.
- Data that must be kept forever by design, such as an immutable ledger or an event store that is the system of record. Plan capacity growth and archiving tiers instead of deletion.
- When a managed service already enforces retention for you (for example, a message broker with a configured retention period). Do not build a second, conflicting purge; just monitor the first.
- Early prototypes that will be thrown away. Write down the accumulators anyway, so the list exists when the prototype survives.

## Trade-offs

| Pros | Cons |
| --- | --- |
| The system can run indefinitely without manual cleanup | Purge jobs add load and need tuning to avoid lock contention |
| Removes a class of slow-burn outages (full disks, memory growth) | Deleting data is irreversible; a wrong rule loses information |
| Keeps queries fast by keeping tables small | Retention rules need agreement from business and legal owners |
| Reduces risky human access to production | More background jobs to monitor, test, and keep running |
| Makes capacity planning predictable | Bounded caches have lower hit rates than unbounded ones |

The central tension is between keeping data and keeping the system healthy. Every row, log line, and cache entry was kept because someone might need it; every one also costs disk, memory, and query time forever. Resolve it with explicit retention policies per data type, archiving to cheaper storage where history matters, and recyclers that are monitored as seriously as the features that create the data.

## Implementation notes

- **Purge in small batches.** One huge `DELETE` can lock a table, bloat the transaction log, and lag replicas. Delete a few thousand rows at a time, pause, and repeat.
- **Prefer partition drops for time-series data.** Partitioning by day or month turns purging into dropping a partition, which is nearly instant. PostgreSQL's declarative partitioning supports this directly.
- **Use built-in expiry where available.** MongoDB TTL indexes, Redis `EXPIRE`, and object storage lifecycle rules recycle data without custom jobs.
- **Monitor the recycler, not only the resource.** Track the age of the oldest row and the count of items purged per run. A janitor that stops running is otherwise invisible until the disk fills.
- **Avoid overlapping runs.** Schedule the next run after the previous one finishes, as the example does, and use a distributed lock or [Leader Election](../leader-election/) if many instances share one database.
- **Bound every in-memory structure.** Maps used as caches, retry queues, and per-client buffers all need limits. A [Bulkhead](../bulkhead/) caps concurrency; Steady State caps growth.
- **Test with time travel.** Inject a clock into caches and run purge jobs against a database seeded with "old" rows. Long soak tests at accelerated rates also reveal growth.
- **Distinguish it from static stability.** [Static Stability](../static-stability/) means a system keeps working when a dependency fails, without needing to change; Steady State means it keeps working as time passes, without needing to be tended. Both reduce surprises, along different axes.

## Known uses

- Michael Nygard's *Release It!* presents Steady State as a stability pattern, with data purging, log rotation, and cache limits as its main examples.
- Database products ship retention mechanisms: MongoDB TTL indexes, Redis key expiry, Apache Cassandra's per-row TTL, and partition dropping in PostgreSQL.
- Object stores such as Amazon S3 offer lifecycle rules that expire or archive objects by age.
- Linux distributions ship `logrotate`, and systemd-journald enforces size and age limits on the journal.
- Kubernetes rotates container logs on nodes and garbage-collects unused images and terminated containers.

## Related patterns

- [Static Stability](../static-stability/): stability under dependency failure, where Steady State is stability over time.
- [Bulkhead](../bulkhead/): bounds concurrent resource use, complementing Steady State's bounds on accumulated resources.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): can surface recycler health, such as purge lag or disk use.
- [Cache-Aside](../cache-aside/): the caches it introduces need size limits and TTLs to stay steady.
- [Idempotency Key](../idempotency-key/): stores keys that must expire, a common source of unbounded growth.
- [Watchdog Timer](../watchdog-timer/): catches processes that stop making progress, a different slow failure.
- [Load Shedding](../load-shedding/): limits incoming work, where Steady State limits retained state.

## References and further reading

- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018, chapter "Stability Patterns", section "Steady State". <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 1st edition, Pragmatic Bookshelf, 2007.
- Betsy Beyer, Chris Jones, Jennifer Petoff, and Niall Richard Murphy (editors), *Site Reliability Engineering*, O'Reilly, 2016, chapter 5, "Eliminating Toil". <https://sre.google/sre-book/eliminating-toil/>
- Colm MacCárthaigh, "Reliability, constant work, and a good cup of coffee", Amazon Builders' Library. <https://aws.amazon.com/builders-library/reliability-and-constant-work/>
- MongoDB documentation, "TTL Indexes". <https://www.mongodb.com/docs/manual/core/index-ttl/>
- Redis documentation, `EXPIRE` command. <https://redis.io/docs/latest/commands/expire/>
- PostgreSQL documentation, "Table Partitioning". <https://www.postgresql.org/docs/current/ddl-partitioning.html>
- Amazon S3 User Guide, "Managing the lifecycle of objects". <https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html>
- Wikipedia, "Log rotation". <https://en.wikipedia.org/wiki/Log_rotation>
