---
title: Connection Pool
slug: connection-pool
category: data
kind: pattern
summary: Keep a bounded set of open database or network connections and lend them to requests, instead of opening and closing a connection for every unit of work.
aliases:
  - Database Connection Pool
  - Connection Pooling
tags:
  - performance
  - resource-management
  - databases
  - concurrency
related:
  - object-pool
  - thread-pool
  - bulkhead
  - timeout
  - resource-acquisition-is-initialization
  - backpressure
  - circuit-breaker
  - lease
---

# Connection Pool

## Summary

A connection pool holds a small number of already-open connections to a database or other server and lends them out to callers for the duration of one unit of work. When the caller is done, the connection goes back to the pool instead of being closed. The pool bounds how many connections exist, makes callers wait (with a timeout) when all are busy, and quietly replaces connections that have gone bad.

## Also known as

Database connection pool, connection pooling. Pools that live in a separate process, such as PgBouncer for PostgreSQL or ProxySQL for MySQL, are called external poolers or connection proxies.

## Intent

Amortize the high cost of establishing connections, and cap the number of concurrent connections a client can open, so that the server is protected from overload and each request pays only for the query it runs.

## Problem

Your order service runs on Node.js and talks to PostgreSQL. The first version opens a connection at the start of every HTTP request and closes it at the end. Under light load nobody notices.

Then a marketing campaign triples traffic. Each new PostgreSQL connection means a TCP handshake, a TLS handshake, authentication, and the server forking a new backend process: easily several milliseconds, more across regions. Requests that need a 1-millisecond query now spend most of their time connecting. Worse, there is no limit. At 800 concurrent requests the service tries to hold 800 connections; the database's `max_connections` is 200, so the rest fail with "too many clients". Each of the eight service instances has the same behavior, and they compete for the same 200 slots. The database, now running hundreds of processes that mostly wait, slows down for everyone, including the reporting jobs that had nothing to do with the campaign.

Two problems are tangled here: connecting is expensive, and unbounded connecting is dangerous. A connection pool addresses both.

## Context and forces

- **Connections are expensive to create.** Network round trips, encryption, authentication, and server-side process or memory allocation add up.
- **Connections are expensive to hold, too.** Each open connection consumes memory on the server; PostgreSQL dedicates a process to each.
- **Servers have hard limits.** The database rejects connections beyond its configured maximum, and degrades well before that.
- **Demand is bursty.** Traffic spikes should queue briefly, not fail instantly or multiply connections.
- **Connections go stale.** Firewalls drop idle connections, servers restart, and failovers move the primary.
- **Connections carry state.** Session settings, temporary tables, open transactions, and prepared statements can leak from one borrower to the next.

## Solution

Create connections ahead of time (or lazily, up to a limit) and keep them in a pool. Callers **acquire** a connection, use it, and **release** it. The pool enforces:

- **A maximum size.** No more than `max` connections exist at once.
- **A wait queue with a timeout.** When all connections are busy, callers wait in first-in, first-out order; if none frees up within `acquireTimeoutMs`, the caller gets an error instead of waiting forever.
- **Validation.** Before lending or periodically, the pool checks that a connection is still alive, and discards it if not.
- **Idle eviction and maximum lifetime.** Connections idle for too long, or older than a set lifetime, are closed and replaced, so the pool shrinks after bursts and picks up DNS or failover changes.
- **Reset on return.** The connection is returned to a clean state, for example by rolling back an open transaction.

The participants are:

- **Pool**: owns the connections, the limits, and the wait queue.
- **Connection factory**: creates, validates, and destroys connections.
- **Pooled connection**: the real connection, plus metadata such as creation time and last use.
- **Borrower**: the request handler or job that needs a connection for one unit of work.

A connection pool is a specialization of the [Object Pool](../object-pool/) pattern for one kind of object with particular properties: costly to create, fragile, stateful, and limited by a remote server. It is also a [Bulkhead](../bulkhead/) of sorts, because its maximum size caps how much of the database any one service can consume. It differs from a [Thread Pool](../thread-pool/), which pools workers that execute tasks; a connection pool pools the channels those workers talk through.

## Structure

```mermaid
sequenceDiagram
    participant H as Request handler
    participant P as Pool
    participant F as Connection factory
    participant DB as Database
    H->>P: acquire()
    alt idle connection available
        P-->>H: connection
    else below max size
        P->>F: create()
        F->>DB: connect, authenticate
        F-->>P: new connection
        P-->>H: connection
    else pool exhausted
        P-->>P: enqueue waiter (with timeout)
    end
    H->>DB: query
    H->>P: release(connection)
    P-->>P: hand to next waiter or mark idle
```

The handler never opens or closes a connection directly. If an idle connection exists, it gets that one at almost no cost. If the pool is below its limit, the pool creates a new one. If the pool is full, the handler waits in line, and either receives the next released connection or times out. Release either hands the connection straight to the next waiter or marks it idle.

## Example

Most drivers ship a pool, and you should use it. Writing a small one shows where the important decisions are. This generic pool works with any connection type through a factory.

```typescript
export interface ConnectionFactory<C> {
  create(): Promise<C>;
  destroy(conn: C): Promise<void>;
  validate(conn: C): Promise<boolean>;
}

export interface PoolOptions {
  max: number;
  acquireTimeoutMs: number;
  idleTimeoutMs: number;
  maxLifetimeMs: number;
}

export class PoolTimeoutError extends Error {
  constructor(waitedMs: number) {
    super(`Timed out after ${waitedMs} ms waiting for a connection`);
    this.name = "PoolTimeoutError";
  }
}

interface Entry<C> { conn: C; createdAt: number; lastUsedAt: number }
interface Waiter<C> { resolve: (e: Entry<C>) => void; reject: (err: Error) => void; timer: ReturnType<typeof setTimeout> }

export class ConnectionPool<C> {
  private readonly idle: Entry<C>[] = [];
  private readonly waiters: Waiter<C>[] = [];
  private total = 0; // idle + in use + being created
  private readonly reaper: ReturnType<typeof setInterval>;

  constructor(private readonly factory: ConnectionFactory<C>, private readonly options: PoolOptions) {
    this.reaper = setInterval(() => void this.evictIdle(), Math.min(options.idleTimeoutMs, 30_000));
    this.reaper.unref?.();
  }

  async use<T>(work: (conn: C) => Promise<T>): Promise<T> {
    const entry = await this.acquire();
    let healthy = true;
    try {
      return await work(entry.conn);
    } catch (error) {
      healthy = await this.factory.validate(entry.conn).catch(() => false);
      throw error;
    } finally {
      if (healthy) this.release(entry);
      else void this.discard(entry);
    }
  }

  private async acquire(): Promise<Entry<C>> {
    while (this.idle.length > 0) {
      const entry = this.idle.pop()!; // most recently used first keeps hot connections warm
      if (this.expired(entry)) { void this.discard(entry); continue; }
      return entry;
    }
    if (this.total < this.options.max) {
      this.total++;
      try {
        const now = Date.now();
        return { conn: await this.factory.create(), createdAt: now, lastUsedAt: now };
      } catch (error) {
        this.total--;
        throw error;
      }
    }
    return new Promise<Entry<C>>((resolve, reject) => {
      const waiter: Waiter<C> = {
        resolve,
        reject,
        timer: setTimeout(() => {
          const index = this.waiters.indexOf(waiter);
          if (index < 0) return; // already served
          this.waiters.splice(index, 1);
          reject(new PoolTimeoutError(this.options.acquireTimeoutMs));
        }, this.options.acquireTimeoutMs),
      };
      this.waiters.push(waiter);
    });
  }

  private release(entry: Entry<C>): void {
    entry.lastUsedAt = Date.now();
    const waiter = this.waiters.shift();
    if (waiter) {
      clearTimeout(waiter.timer);
      waiter.resolve(entry);
    } else {
      this.idle.push(entry);
    }
  }

  private async discard(entry: Entry<C>): Promise<void> {
    this.total--;
    await this.factory.destroy(entry.conn).catch(() => undefined);
    if (this.waiters.length > 0 && this.total < this.options.max) {
      // Capacity freed while callers wait: create a replacement and hand it over.
      this.total++;
      this.factory.create().then(
        (conn) => { const now = Date.now(); this.release({ conn, createdAt: now, lastUsedAt: now }); },
        () => { this.total--; },
      );
    }
  }

  private expired(entry: Entry<C>): boolean {
    const now = Date.now();
    return now - entry.createdAt > this.options.maxLifetimeMs || now - entry.lastUsedAt > this.options.idleTimeoutMs;
  }

  private async evictIdle(): Promise<void> {
    const keep = this.idle.filter((e) => !this.expired(e));
    const drop = this.idle.filter((e) => this.expired(e));
    this.idle.splice(0, this.idle.length, ...keep);
    await Promise.all(drop.map((e) => this.discard(e)));
  }

  async close(): Promise<void> {
    clearInterval(this.reaper);
    for (const w of this.waiters.splice(0)) { clearTimeout(w.timer); w.reject(new Error("Pool closed")); }
    await Promise.all(this.idle.splice(0).map((e) => this.discard(e)));
  }
}
```

Here it wraps a database driver's raw connection in an order service. The `use` helper guarantees release even when the work throws, which is the single most important property of any pool API.

```typescript
interface DbConnection {
  query<R>(sql: string, params?: unknown[]): Promise<{ rows: R[] }>;
  end(): Promise<void>;
}
declare function openConnection(url: string): Promise<DbConnection>;

const pool = new ConnectionPool<DbConnection>(
  {
    create: () => openConnection(process.env.DATABASE_URL!),
    destroy: (c) => c.end(),
    validate: async (c) => {
      try { await c.query("SELECT 1"); return true; } catch { return false; }
    },
  },
  { max: 10, acquireTimeoutMs: 2_000, idleTimeoutMs: 60_000, maxLifetimeMs: 30 * 60_000 },
);

export async function getOrderTotal(orderId: string): Promise<number> {
  return pool.use(async (db) => {
    const { rows } = await db.query<{ total_cents: string }>(
      "SELECT sum(quantity * unit_price_cents) AS total_cents FROM order_lines WHERE order_id = $1",
      [orderId],
    );
    return Number(rows[0]?.total_cents ?? 0);
  });
}

export async function placeOrder(orderId: string, customerId: string): Promise<void> {
  await pool.use(async (db) => {
    await db.query("BEGIN");
    try {
      await db.query("INSERT INTO orders (id, customer_id) VALUES ($1, $2)", [orderId, customerId]);
      await db.query("COMMIT");
    } catch (error) {
      await db.query("ROLLBACK"); // never return a connection mid-transaction
      throw error;
    }
  });
}
```

Notice the size: 10, not 100. With eight instances, that is 80 connections, comfortably under the database's limit, and enough to saturate a database with a modest number of cores. The two-second acquire timeout turns pool exhaustion into a fast, visible error that a caller can map to a "503 Service Unavailable" response, rather than requests piling up indefinitely.

## When to use

- Any service that talks to a relational database, a cache server, or another protocol with expensive connection setup, under concurrent load.
- You need to cap how many connections each instance opens, so the total across all instances stays below the server's limit.
- Request latency matters and connection setup is a noticeable fraction of it.
- Many short units of work (web requests, queue messages) each need a connection briefly.
- In front of a database shared by many clients, as an external pooler, to multiplex thousands of client connections onto a few hundred server connections.

## When to not use

- Short-lived scripts and command-line tools that run one query and exit; a single connection is simpler.
- Serverless functions with many short-lived instances: an in-process pool per instance multiplies connections; use an external pooler or a data API instead.
- Protocols that multiplex many requests on one connection, such as HTTP/2 or gRPC; one or a few long-lived connections usually suffice, and client libraries manage them.
- Workloads that need dedicated session state for a long time, such as a long-running migration or a `LISTEN` subscription; use a dedicated connection outside the pool.
- As a fix for slow queries. A bigger pool in front of a saturated database makes everything slower; fix the queries or scale the database.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Removes connection setup from the request path | Idle connections hold server resources even when unused |
| Caps load on the server per client instance | A badly sized pool either starves callers or overloads the server |
| Queues bursts briefly instead of failing them | Waiting adds latency that can be hard to see without metrics |
| Replaces broken connections transparently | Session state can leak between borrowers if not reset |
| Gives a natural point for metrics and back-pressure | Leaked (never released) connections exhaust the pool slowly and silently |

The central tension is pool size. Too small and requests queue while the database sits idle; too large and the database spends its time context-switching between hundreds of mostly-waiting sessions, which makes every query slower. The counterintuitive lesson, explained well in the HikariCP project's "About Pool Sizing" article, is that a database is limited by its CPU cores and disks, so the optimal total number of active connections is small, often a few times the core count. Use [Little's law](https://en.wikipedia.org/wiki/Little%27s_law) for a first estimate (connections needed is roughly request rate times average time each request holds a connection), then measure acquire wait time and database load and adjust.

## Implementation notes

- **Always release in a `finally`.** A `use(fn)` or callback-style API, in the spirit of [Resource Acquisition Is Initialization](../resource-acquisition-is-initialization/), prevents leaks better than bare `acquire` and `release`. Enable leak detection (a warning when a connection is held longer than a threshold) in development.
- **Set an acquire timeout.** Waiting forever converts database trouble into thread or memory exhaustion in your service. Pair it with a query [Timeout](../timeout/).
- **Budget connections globally.** Sum `max` across all instances, workers, and background jobs, and keep it under the server's limit with headroom for administration and migrations.
- **Set a maximum lifetime shorter than infrastructure timeouts.** Load balancers, NAT gateways, and firewalls drop idle connections silently. Retiring connections before that, and after failovers, avoids "connection reset" errors on the first query.
- **Reset session state.** Roll back open transactions and reset session settings on return. External poolers in transaction mode cannot preserve session features such as session-level prepared statements or advisory locks, which surprises many teams.
- **Watch the metrics.** Track active, idle, and pending counts, acquire wait time, and timeouts. Rising wait time with an idle database means the pool is too small; rising wait time with a busy database means the pool is not the problem.
- **Protect the pool from one slow dependency.** Separate pools for different databases or workloads act as bulkheads; a [Circuit Breaker](../circuit-breaker/) stops callers from queuing for a database that is down.
- **Use the pool as a back-pressure signal.** When acquire times out, shed load upstream rather than retrying immediately, as described in [Backpressure](../backpressure/).

## Known uses

- HikariCP is the default connection pool in Spring Boot for JDBC.
- node-postgres provides `pg.Pool` with `max`, idle timeout, and connection timeout settings.
- ADO.NET pools connections automatically per connection string in SQL Server and other providers.
- PgBouncer and Amazon RDS Proxy pool and multiplex PostgreSQL connections outside the application.
- Go's `database/sql` package manages a pool inside every `sql.DB` handle, configured with `SetMaxOpenConns` and `SetConnMaxLifetime`.

## Related patterns

- [Object Pool](../object-pool/): the general pattern; a connection pool adds validation, lifetimes, and server-side limits.
- [Thread Pool](../thread-pool/): pools workers rather than connections; size the two together, since each busy worker may hold a connection.
- [Bulkhead](../bulkhead/): separate pools per workload isolate failures and contention.
- [Timeout](../timeout/): bounds both the wait for a connection and the query that runs on it.
- [Resource Acquisition Is Initialization](../resource-acquisition-is-initialization/): ties connection release to scope, preventing leaks.
- [Backpressure](../backpressure/): an exhausted pool is a signal to slow producers down.
- [Circuit Breaker](../circuit-breaker/): stops waiting on a database that is failing.
- [Lease](../lease/): a time-bounded loan, which is what a borrowed connection with leak detection effectively becomes.

## References and further reading

- Brian Goetz, Tim Peierls, Joshua Bloch, Joseph Bowbeer, David Holmes, and Doug Lea, *Java Concurrency in Practice*, Addison-Wesley, 2006. Chapter 5 shows how counting semaphores bound resource pools such as connection pools.
- Brett Wooldridge, "About Pool Sizing", HikariCP wiki. <https://github.com/brettwooldridge/HikariCP/wiki/About-Pool-Sizing>
- node-postgres documentation, "Pooling". <https://node-postgres.com/features/pooling>
- PgBouncer documentation. <https://www.pgbouncer.org/>
- Microsoft, "SQL Server connection pooling (ADO.NET)". <https://learn.microsoft.com/en-us/dotnet/framework/data/adonet/sql-server-connection-pooling>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. Discusses blocked threads and resource pool exhaustion as stability anti-patterns. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- PostgreSQL documentation, "Connections and Authentication" (`max_connections`). <https://www.postgresql.org/docs/current/runtime-config-connection.html>
- Wikipedia, "Connection pool". <https://en.wikipedia.org/wiki/Connection_pool>
