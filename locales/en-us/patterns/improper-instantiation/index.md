---
title: Improper Instantiation
slug: improper-instantiation
category: anti-patterns
kind: anti-pattern
summary: Creating a new instance of an object that is meant to be created once and shared, such as a database pool or HTTP client, on every request.
aliases:
  - Client-per-Request
  - Per-Call Instantiation
tags:
  - performance
  - cloud
  - connection-management
  - resource-management
related:
  - connection-pool
  - object-pool
  - singleton
  - dependency-injection
  - flyweight
  - lazy-initialization
  - busy-database
  - chatty-i-o
---

# Improper Instantiation

## Summary

Improper Instantiation is the habit of constructing an expensive, shareable object, such as a database connection pool, an HTTP client, a cloud SDK client, or a compiled template, inside the code path that runs for every request, and throwing it away a moment later. Each construction pays a setup cost (sockets, TLS handshakes, authentication, metadata lookups) that the object was designed to amortize across thousands of calls. Under light load nothing looks wrong; under real load the service runs out of sockets, connections, or memory and latency climbs for no obvious reason.

## Also known as

Microsoft's Azure performance antipatterns catalog uses the name Improper Instantiation. You will also hear "client-per-request", "new-ing up the pool in the handler", or, in the .NET world, the specific "`HttpClient` per request" problem that made the pattern famous.

## Symptoms

- **Throughput collapses before CPU does.** The service saturates at a modest request rate while CPU and memory look fine. The limit is something countable: sockets, database connections, file handles.
- **Socket exhaustion errors.** Errors such as `EADDRNOTAVAIL`, "address already in use", or "cannot assign requested address" appear on the client side. Thousands of sockets sit in `TIME_WAIT`, each holding an [ephemeral port](https://en.wikipedia.org/wiki/Ephemeral_port) for a minute or more after it was closed.
- **The database reports "too many connections".** Every request opened a fresh pool, so the database sees connection counts proportional to concurrent requests multiplied by instances, rather than a small, stable number.
- **High latency on the first byte.** Traces show a TCP connect and a TLS handshake on every outbound call, where you expected a reused [persistent connection](https://en.wikipedia.org/wiki/HTTP_persistent_connection).
- **Memory growth and garbage-collection pressure.** Large objects (pools, parsers, caches inside SDK clients) are allocated and discarded per request.
- **Load tests pass, production fails.** A short test with low concurrency never hits the limits that a sustained production load does.

## Causes

- **Copy-pasted quick starts.** Documentation often shows "create a client, make a call" in a few lines. Pasted into a request handler, the "create" step runs every time.
- **Misplaced cleanup instincts.** Developers taught to dispose of everything they create write `try { ... } finally { client.close() }` around each call, which is right for a connection borrowed from a pool and wrong for the pool itself.
- **Fear of shared state.** Some teams avoid long-lived objects because they once hit a thread-safety bug. Most modern clients and pools are designed for concurrent use, and their documentation says so.
- **Hidden construction.** A helper function or a dependency injection registration with a transient lifetime creates a new client each time it is resolved, so the problem is invisible at the call site.
- **Serverless and per-invocation thinking.** In function platforms, code inside the handler runs per invocation, while module-level code runs once per container. Putting client setup in the handler is a common mistake.

## Consequences

- **Resource exhaustion.** Ephemeral ports, file descriptors, and database connection slots are finite. Running out turns a performance issue into an outage.
- **Wasted latency.** A TLS handshake to a remote region can cost tens of milliseconds, paid on every request instead of once per connection lifetime.
- **Load shifted onto dependencies.** Each new pool authenticates to the database, which spends CPU on connection setup instead of queries. This often shows up as a [Busy Database](../busy-database/) even though queries are cheap.
- **Unpredictable failures under scale-out.** Adding instances multiplies the connection count, so the "fix" of scaling out makes the database limit arrive sooner.
- **Lost optimizations.** Objects built for reuse often hold caches (DNS results, prepared statements, authentication tokens, schema metadata) that never get a chance to warm up.

## Example

An inventory service exposes an endpoint that returns stock levels for a SKU (stock-keeping unit). The developer creates a PostgreSQL pool inside the handler and ends it when done, believing that this keeps resources tidy.

```typescript
import { createServer } from "node:http";
import { Pool } from "pg";

interface StockLevel {
  sku: string;
  warehouseId: string;
  onHand: number;
}

async function getStockLevels(sku: string): Promise<StockLevel[]> {
  // Anti-pattern: a brand-new pool (and TCP + TLS + auth handshake) per request.
  const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 10 });
  try {
    const result = await pool.query<{ sku: string; warehouse_id: string; on_hand: number }>(
      "SELECT sku, warehouse_id, on_hand FROM stock WHERE sku = $1",
      [sku],
    );
    return result.rows.map((r) => ({ sku: r.sku, warehouseId: r.warehouse_id, onHand: r.on_hand }));
  } finally {
    await pool.end();
  }
}

async function notifyReorder(sku: string): Promise<void> {
  // Same mistake for HTTP: a new keep-alive agent per call means nothing is ever kept alive.
  const { Agent, request } = await import("node:https");
  const agent = new Agent({ keepAlive: true });
  await new Promise<void>((resolve, reject) => {
    const req = request("https://purchasing.example.com/reorders", { method: "POST", agent }, (res) => {
      res.resume();
      res.on("end", () => resolve());
    });
    req.on("error", reject);
    req.end(JSON.stringify({ sku }));
  });
  agent.destroy();
}

createServer(async (req, res) => {
  const sku = new URL(req.url ?? "/", "http://localhost").searchParams.get("sku") ?? "";
  const levels = await getStockLevels(sku);
  if (levels.every((l) => l.onHand === 0)) await notifyReorder(sku);
  res.writeHead(200, { "content-type": "application/json" });
  res.end(JSON.stringify(levels));
}).listen(8080);
```

At 20 requests per second this works. At 500 requests per second across ten instances, the database sees thousands of connection attempts per second, each one authenticated and torn down, and the purchasing service sees a fresh TLS handshake for every reorder. The `max: 10` setting is meaningless, because each pool serves exactly one query.

## Refactored solution

Create shareable objects once per process, pass them to the code that needs them, and close them only when the process shuts down. The pool hands out connections and takes them back; the agent keeps sockets open between calls.

```typescript
import { createServer } from "node:http";
import { Agent, request } from "node:https";
import { Pool } from "pg";

interface StockLevel {
  sku: string;
  warehouseId: string;
  onHand: number;
}

// Long-lived, shared, safe for concurrent use. Created once at startup.
class InventoryRepository {
  constructor(private readonly pool: Pool) {}

  async stockFor(sku: string): Promise<StockLevel[]> {
    const result = await this.pool.query<{ sku: string; warehouse_id: string; on_hand: number }>(
      "SELECT sku, warehouse_id, on_hand FROM stock WHERE sku = $1",
      [sku],
    );
    return result.rows.map((r) => ({ sku: r.sku, warehouseId: r.warehouse_id, onHand: r.on_hand }));
  }
}

class PurchasingClient {
  constructor(private readonly agent: Agent, private readonly baseUrl: string) {}

  requestReorder(sku: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const req = request(
        new URL("/reorders", this.baseUrl),
        { method: "POST", agent: this.agent, headers: { "content-type": "application/json" }, timeout: 2_000 },
        (res) => {
          res.resume();
          res.on("end", () => (res.statusCode && res.statusCode < 300 ? resolve() : reject(new Error(`HTTP ${res.statusCode}`))));
        },
      );
      req.on("timeout", () => req.destroy(new Error("reorder request timed out")));
      req.on("error", reject);
      req.end(JSON.stringify({ sku }));
    });
  }
}

// Composition root: the only place that constructs infrastructure.
const pool = new Pool({ connectionString: process.env.DATABASE_URL, max: 20, idleTimeoutMillis: 30_000 });
const agent = new Agent({ keepAlive: true, maxSockets: 50 });
const inventory = new InventoryRepository(pool);
const purchasing = new PurchasingClient(agent, "https://purchasing.example.com");

const server = createServer(async (req, res) => {
  try {
    const sku = new URL(req.url ?? "/", "http://localhost").searchParams.get("sku") ?? "";
    const levels = await inventory.stockFor(sku);
    if (levels.every((l) => l.onHand === 0)) await purchasing.requestReorder(sku);
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify(levels));
  } catch {
    res.writeHead(503).end();
  }
}).listen(8080);

// Close shared resources once, on shutdown.
process.on("SIGTERM", () => {
  server.close(async () => {
    agent.destroy();
    await pool.end();
  });
});
```

The changes are small but they change the resource profile completely:

- The pool is created once, at startup, with a deliberate size. The database now sees at most 20 connections per instance, and you can do the arithmetic: instances times pool size must fit under the database's connection limit.
- Outbound HTTP reuses sockets, so the TLS handshake happens once per connection, and `maxSockets` caps how many connections the service can open to purchasing.
- Construction lives in one place, the composition root, which makes lifetimes visible and testable. With a [Dependency Injection](../dependency-injection/) container, register these objects with a singleton lifetime rather than a transient one.
- Cleanup still happens, but at the right granularity: once, when the process shuts down.

Some notes for applying the fix elsewhere:

- **Read the client's documentation on thread safety and lifetime.** Most official SDK clients (for databases, object storage, message brokers, and HTTP) say explicitly that one instance should be reused for the life of the application. Microsoft's guidance for .NET's `HttpClient` is a well-known example.
- **Watch for stale state in long-lived objects.** A client that resolves DNS once and keeps connections forever will not notice a failover. Configure connection lifetimes or idle timeouts so connections recycle periodically, rather than going back to per-request creation.
- **In serverless functions, initialize outside the handler.** Module-level code runs once per container and is reused across warm invocations.
- **Do not confuse a shared object with global mutable state.** Share the pool and the client; keep request-specific data (user identity, transaction state) in per-request objects.
- **Prove it with metrics.** Track open connections, connection creation rate, and sockets in `TIME_WAIT`. After the fix, the creation rate should drop to near zero in steady state.

## When to use

Creating an object per request is sometimes the correct, deliberate choice:

- **The object is cheap and holds no external resources.** Value objects, small data transfer objects, and request-scoped context are meant to be created per request.
- **The object is not safe for concurrent use and cannot be pooled.** Some legacy drivers or parsers keep per-call state. Prefer a pool of instances, but if usage is rare, per-call creation can be acceptable.
- **Isolation matters more than performance.** A one-off administrative script, a test that needs a fresh client to avoid shared state, or a security boundary where per-tenant credentials must never mix.
- **Very low, bursty volume.** A nightly job that makes three calls gains nothing from a long-lived client, and a short-lived one avoids holding idle connections open all day.

## When to not use

- **On any hot request path.** Pools, HTTP clients, SDK clients, and compiled regular expressions or templates belong at process scope.
- **When the object wraps network connections.** Sockets and TLS sessions are exactly the expensive resource a client exists to reuse.
- **When you scale out horizontally.** Per-request creation multiplies connection counts by instance count and will hit database or port limits.
- **In serverless handlers with warm reuse.** Creating clients inside the handler throws away the main benefit of a warm container.
- **When the library documents a singleton lifetime.** Fighting the intended lifetime invites both performance problems and subtle bugs.

## Related patterns

- [Connection Pool](../connection-pool/): the mechanism that improper instantiation defeats by creating a new pool per request.
- [Object Pool](../object-pool/): the general pattern for reusing expensive objects that cannot be shared concurrently.
- [Singleton](../singleton/): one way to guarantee a single instance, though passing the instance explicitly is usually cleaner than a global accessor.
- [Dependency Injection](../dependency-injection/): makes lifetimes explicit; registering a client as transient is a common hidden cause.
- [Lazy Initialization](../lazy-initialization/): creates the shared object on first use instead of at startup, still only once.
- [Flyweight](../flyweight/): shares immutable intrinsic state across many uses, a related form of reuse.
- [Busy Database](../busy-database/): a symptom you may see when the database spends its time accepting connections.
- [Chatty I/O](../chatty-i-o/): a sibling performance anti-pattern about too many small calls rather than too many new clients.

## References and further reading

- Microsoft, "Improper Instantiation antipattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/improper-instantiation/>
- Microsoft, "Performance antipatterns for cloud applications", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Microsoft, "Guidelines for using HttpClient", .NET documentation. <https://learn.microsoft.com/en-us/dotnet/fundamentals/networking/http/httpclient-guidelines>
- Node.js documentation, "HTTP" module, including `http.Agent` and keep-alive behavior. <https://nodejs.org/api/http.html>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. Covers connection pools, resource exhaustion, and capacity anti-patterns. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Wikipedia, "Connection pool". <https://en.wikipedia.org/wiki/Connection_pool>
- Wikipedia, "HTTP persistent connection". <https://en.wikipedia.org/wiki/HTTP_persistent_connection>
- Wikipedia, "Ephemeral port". <https://en.wikipedia.org/wiki/Ephemeral_port>
