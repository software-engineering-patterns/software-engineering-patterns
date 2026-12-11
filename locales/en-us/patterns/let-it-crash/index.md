---
title: Let It Crash
slug: let-it-crash
category: resilience
kind: pattern
summary: Write workers for the happy path, let them fail loudly on anything unexpected, and rely on an isolated supervisor to restart them in a known good state.
aliases:
  - Fail and Restart
  - Crash and Restart
tags:
  - fault-tolerance
  - erlang
  - supervision
  - process-isolation
related:
  - supervisor-tree
  - fail-fast
  - actor-model
  - watchdog-timer
  - bulkhead
  - circuit-breaker
  - dead-letter-channel
  - health-endpoint-monitoring
---

# Let It Crash

## Summary

Let It Crash is a way of handling unexpected errors: instead of trying to recover inside the code that hit the problem, you let that unit of work fail immediately and completely, and a separate supervisor restarts it from a clean state. It comes from the [Erlang](https://en.wikipedia.org/wiki/Erlang_(programming_language)) community and Joe Armstrong's 2003 doctoral thesis, and it works only when failing units are isolated from each other and something is always watching them.

## Also known as

Fail and Restart, Crash and Restart. The idea overlaps with [crash-only software](https://en.wikipedia.org/wiki/Crash-only_software), described by George Candea and Armando Fox, in which the only way to stop a component is to crash it and the only way to start it is to recover.

## Intent

Separate the code that does the work from the code that handles failure, keep the worker simple by not anticipating every possible error, and recover from unexpected faults by restarting into a known good state rather than by patching a possibly corrupted one.

## Problem

A service keeps one long-lived connection per warehouse, receiving stock updates and applying them to the inventory database. The code began simply: read a message, parse it, update a row, acknowledge.

Over time, defensive handling crept in. If the parse fails, log and skip. If the SKU is unknown, try a lookup in another table, then skip. If the database times out, retry three times, then mark the connection "degraded" and keep going. If an internal map of in-progress batches ends up with a batch that has no start marker, reset part of it. Every branch was added after an incident, and every branch tries to keep this one connection alive.

The result is code that is mostly error handling, much of it never tested, and some of it wrong. Worse, after a few partial recoveries the worker's in-memory state no longer matches reality. A batch counter is off by one, a cached warehouse configuration is stale, and nobody can say what state the worker is in. The failures it does not anticipate, the truly unexpected ones, are handled worst of all: they leave the worker half-alive, holding a connection and doing nothing useful.

Armstrong's observation is that you cannot anticipate every error, and code that tries to recover in place from an error it does not understand is guessing. A process that is restarted from scratch, by contrast, is in a state that has been tested every time the system started.

## Context and forces

- **Unexpected errors happen.** Bugs, corrupted input, and rare timing issues will occur in any long-running system, whatever the test coverage.
- **Recovery code is rarely exercised.** Error branches run seldom, so they are the least tested code in the system.
- **Corrupted state spreads.** A component that continues after an inconsistency may write bad data or make wrong decisions downstream.
- **Restart is a well-tested path.** Startup code runs on every deploy, so it is exercised constantly.
- **Isolation has a cost.** Restarting one unit safely requires that it does not share mutable state with others.
- **Some errors are expected and must be handled.** Validation errors, "not found" results, and user mistakes are normal outcomes, not crashes.

## Solution

Divide the system into small, isolated units of work, and give each a supervisor that watches it. Then follow two rules:

1. **Workers handle expected outcomes and crash on everything else.** A worker validates input it receives from outside and handles business outcomes that are part of its job. For anything it did not expect, such as an impossible state, a broken invariant, or a dependency behaving strangely, it does not try to repair itself. It throws, exits, or otherwise [fails fast](https://en.wikipedia.org/wiki/Fail-fast_system), and makes the reason visible.
2. **Supervisors restart, never repair.** A supervisor does no business work. It starts its children, notices when one dies, logs why, and starts a fresh copy. If children crash too often in a short window, the supervisor gives up and crashes itself, escalating the problem to its own supervisor.

The participants are:

- **Worker**: an isolated unit, such as an Erlang process, an OS process, or a container, with its own state.
- **Supervisor**: starts workers, monitors them, and applies a restart strategy and a restart limit.
- **Restart strategy**: which children to restart when one fails. In Erlang/OTP, `one_for_one` restarts only the failed child, `one_for_all` restarts all siblings, and `rest_for_one` restarts the failed child and those started after it.
- **Restart intensity**: the maximum number of restarts allowed in a period, so a persistently failing child cannot loop forever.
- **Error kernel**: the small, carefully written core that must not fail, such as the supervisors themselves and the durable state they rely on.

The pattern depends on isolation. In Erlang, processes share no memory, and a crash in one cannot corrupt another. In other environments, you get the same guarantee from operating-system processes, containers, or carefully constrained in-process tasks whose state is fully discarded on restart. Durable state lives outside the worker, in a database or log, so that a restart loses only work in progress, and that work is redelivered.

Let It Crash does not mean "ignore errors". It means handle errors at the right level. The worker reports, the supervisor recovers, and the operator is told when recovery is not working.

## Structure

```mermaid
flowchart TD
    Root[Root supervisor] --> WS[Warehouse feed supervisor<br/>one_for_one, max 5 restarts / 60 s]
    Root --> API[HTTP API supervisor]
    WS --> W1[Feed worker: warehouse NYC]
    WS --> W2[Feed worker: warehouse DAL]
    WS --> W3[Feed worker: warehouse RNO]
    W2 -. crash: invariant violated .-> WS
    WS -. restart fresh W2 .-> W2
    WS -. too many restarts: escalate .-> Root
```

Each warehouse has its own feed worker under a shared supervisor using a one-for-one strategy. When the Dallas worker hits a broken invariant, it crashes. The supervisor logs the reason and starts a new Dallas worker, which reconnects and resumes from the last acknowledged message. The other two warehouses are untouched. If Dallas keeps crashing more than five times in a minute, the supervisor stops trying and fails itself, and the root supervisor decides what to do next, for example restarting the whole feed subsystem or shutting down so the orchestrator can replace the instance.

## Example

Node.js has no Erlang-style processes, so this TypeScript supervisor manages in-process async tasks. Each child gets a fresh state object and an `AbortSignal` on every start, and the supervisor escalates when restarts exceed the intensity limit.

```typescript
type RestartPolicy = "permanent" | "transient" | "temporary";

export interface ChildSpec {
  id: string;
  restart: RestartPolicy; // permanent: always; transient: only after a crash; temporary: never
  start(signal: AbortSignal): Promise<void>;
}

export class RestartIntensityExceeded extends Error {
  constructor(supervisor: string, public readonly lastError: unknown) {
    super(`supervisor "${supervisor}" exceeded its restart intensity`, { cause: lastError });
    this.name = "RestartIntensityExceeded";
  }
}

export class Supervisor {
  private readonly controllers = new Map<string, AbortController>();
  private readonly restarts: number[] = [];
  private stopped = false;
  private failure?: (error: RestartIntensityExceeded) => void;

  constructor(
    private readonly name: string,
    private readonly children: readonly ChildSpec[],
    private readonly intensity = { maxRestarts: 5, periodMs: 60_000 },
    private readonly log: (event: Record<string, unknown>) => void = (e) => console.log(JSON.stringify(e)),
  ) {}

  /** Resolves when stopped; rejects if restart intensity is exceeded (escalation). */
  run(): Promise<void> {
    return new Promise((resolve, reject) => {
      this.failure = (error) => {
        this.stop();
        reject(error);
      };
      this.onStopped = resolve;
      for (const child of this.children) this.startChild(child);
    });
  }

  private onStopped?: () => void;

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    for (const controller of this.controllers.values()) controller.abort();
    this.onStopped?.();
  }

  private startChild(child: ChildSpec): void {
    const controller = new AbortController();
    this.controllers.set(child.id, controller);
    this.log({ supervisor: this.name, child: child.id, event: "started" });

    child.start(controller.signal).then(
      () => this.onExit(child, controller, undefined),
      (error: unknown) => this.onExit(child, controller, error ?? new Error("unknown crash")),
    );
  }

  private onExit(child: ChildSpec, controller: AbortController, error: unknown): void {
    if (this.stopped || controller.signal.aborted) return;
    const crashed = error !== undefined;
    this.log({
      supervisor: this.name,
      child: child.id,
      event: crashed ? "crashed" : "exited",
      reason: crashed ? String(error) : undefined,
    });

    const shouldRestart = child.restart === "permanent" || (child.restart === "transient" && crashed);
    if (!shouldRestart) return;

    const now = Date.now();
    this.restarts.push(now);
    while (this.restarts.length && this.restarts[0] <= now - this.intensity.periodMs) this.restarts.shift();
    if (this.restarts.length > this.intensity.maxRestarts) {
      this.failure?.(new RestartIntensityExceeded(this.name, error));
      return;
    }
    this.startChild(child);
  }
}
```

The worker is written for the happy path. It validates external input with a schema check, because malformed messages from a warehouse are an expected outcome. It does not try to repair a broken internal invariant; it throws, and the unacknowledged message is redelivered to the fresh worker.

```typescript
interface StockMessage { messageId: string; sku: string; warehouseId: string; delta: number; batchId: string }

interface FeedSubscription {
  next(signal: AbortSignal): Promise<{ body: unknown; ack(): Promise<void>; reject(): Promise<void> }>;
  close(): Promise<void>;
}

declare function subscribe(warehouseId: string): Promise<FeedSubscription>;
declare function applyStockDelta(message: StockMessage): Promise<void>; // idempotent by messageId

function parseStockMessage(body: unknown): StockMessage | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  const m = body as Record<string, unknown>;
  const ok =
    typeof m.messageId === "string" &&
    typeof m.sku === "string" &&
    typeof m.warehouseId === "string" &&
    typeof m.batchId === "string" &&
    Number.isInteger(m.delta);
  return ok ? (m as unknown as StockMessage) : undefined;
}

function warehouseFeed(warehouseId: string): ChildSpec {
  return {
    id: `feed-${warehouseId}`,
    restart: "permanent",
    async start(signal) {
      const openBatches = new Set<string>(); // fresh state on every start
      const feed = await subscribe(warehouseId);
      try {
        while (!signal.aborted) {
          const delivery = await feed.next(signal);
          const message = parseStockMessage(delivery.body);
          if (!message) {
            await delivery.reject(); // expected: bad input goes to the dead-letter queue
            continue;
          }
          if (message.warehouseId !== warehouseId) {
            // Unexpected: routing is broken. Do not guess; crash and let the supervisor restart.
            throw new Error(`feed for ${warehouseId} received message for ${message.warehouseId}`);
          }
          openBatches.add(message.batchId);
          await applyStockDelta(message);
          await delivery.ack();
        }
      } finally {
        await feed.close();
      }
    },
  };
}

const feeds = new Supervisor(
  "warehouse-feeds",
  ["nyc", "dal", "rno"].map(warehouseFeed),
  { maxRestarts: 5, periodMs: 60_000 },
);

feeds.run().catch((error: unknown) => {
  // Escalation: this instance cannot heal itself. Exit so the orchestrator replaces it.
  console.error("fatal:", error);
  process.exit(1);
});

process.once("SIGTERM", () => feeds.stop());
```

Notice where the error handling lives. The worker contains one expected-error branch (malformed input goes to a [Dead Letter Channel](../dead-letter-channel/)) and one deliberate crash. Retries, backoff, and state reset all happen through the supervisor, and `applyStockDelta` is idempotent so that a redelivered message after a crash is harmless. The final escalation hands the problem to the next level, here the process manager, which is a supervisor too.

## When to use

- Long-running workers with independent units of work: connections, sessions, per-tenant consumers, per-device handlers.
- Runtimes that provide cheap isolation, such as Erlang/OTP and Elixir, or actor frameworks such as Akka.
- Systems where the durable state lives outside the worker, so a restart loses only in-flight work that can be redone.
- Faults that are transient or tied to bad in-memory state, which a clean restart actually fixes.
- Process-level design in any language: one job per process or container, restarted by systemd, a container orchestrator, or a process manager.

## When to not use

- Expected, recoverable outcomes. A "card declined" or "invalid email" is business logic, not a crash.
- When units share mutable state, such as a global in-process cache, that a crash can leave inconsistent. Restarting one unit does not clean up what it corrupted elsewhere.
- When a crash loses data that cannot be recovered: unacknowledged messages without redelivery, writes without transactions, partially sent files without resumption.
- When the cause is deterministic and external, for example a poison message or a missing configuration value. Restarts just loop until the intensity limit; handle the input or fail permanently instead.
- Short-lived request handlers where the framework already isolates each request; the "crash" there is just an error response.
- Embedded or safety-critical code that cannot restart quickly, where a [Watchdog Timer](../watchdog-timer/) and formal recovery procedures are more appropriate.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Worker code stays small and focused on the happy path | Requires real isolation, which many runtimes do not provide cheaply |
| Recovery uses the well-tested startup path | In-flight work is lost and must be redelivered or redone |
| Corrupted in-memory state is discarded, not patched | Crash loops can hide deterministic bugs behind restarts |
| Failures are explicit and visible in logs and metrics | Restarting has a cost: reconnecting, warming caches, reloading data |
| Faults stay contained to the unit that failed | Needs idempotent processing so redelivery is safe |

The central tension is between local recovery and clean restarts. Recovering in place keeps work flowing without interruption, but it trusts state that may already be wrong. Restarting throws that state away and starts from a known point, at the cost of the work in progress and the time to restart. Let It Crash chooses restarts for the unexpected and keeps local handling for the expected. It pays off when restarts are cheap and isolation is real; it backfires when a crash corrupts shared state or loses data.

## Implementation notes

- **Draw the line between expected and unexpected.** Write it down per worker. Input validation and business outcomes are handled; broken invariants and impossible states crash.
- **Keep the error kernel small.** Supervisors, configuration loading, and durable storage must be simple and solid, because everything else depends on them.
- **Set restart intensity deliberately.** Too low and transient blips escalate needlessly; too high and a crash loop burns resources. Add backoff between restarts if reconnection is expensive.
- **Make processing idempotent.** Acknowledge after work completes, and make the work safe to repeat, often with an [Idempotency Key](../idempotency-key/).
- **Handle poison messages.** A message that crashes every worker that touches it needs a redelivery limit and a dead-letter destination, or the supervisor will escalate for the wrong reason.
- **Log the reason, every time.** A crash without a stack trace and context is just a mysterious restart. Count restarts per child and alert on the rate.
- **Get isolation from the platform when the runtime lacks it.** In Node.js, Python, or Java, separate processes, worker threads with no shared state, or containers give stronger isolation than in-process tasks. Configure systemd's `Restart=on-failure` or a container restart policy as the outer supervisor.
- **Compose supervisors into trees.** Grouping supervisors under supervisors gives layered recovery, which is the subject of [Supervisor Tree](../supervisor-tree/).
- **Distinguish it from the neighbors.** [Fail Fast](../fail-fast/) is the worker-side half of the pattern: detect and report errors immediately. Let It Crash adds the supervisor-side half: restart in a clean state. A [Circuit Breaker](../circuit-breaker/) protects callers from a failing dependency; Let It Crash recovers the failing component itself.

## Known uses

- Erlang/OTP supervisors and behaviors, which are the origin of the pattern and are used in telecom switches, messaging systems, and databases built on the BEAM virtual machine.
- Elixir's `Supervisor` module, which offers the same strategies (`:one_for_one`, `:one_for_all`, `:rest_for_one`) on the same runtime.
- Akka, whose actors are supervised by their parents and can be restarted, resumed, or stopped on failure.
- Kubernetes restarts failed containers according to the pod's restart policy, with increasing back-off between restarts.
- systemd restarts failed services with `Restart=` settings and limits restart bursts with `StartLimitBurst` and `StartLimitIntervalSec`.

## Related patterns

- [Supervisor Tree](../supervisor-tree/): organizes supervisors hierarchically so failures escalate level by level.
- [Fail Fast](../fail-fast/): the worker's half of the bargain, surfacing errors at once instead of continuing.
- [Actor Model](../actor-model/): isolated units that communicate by messages, the natural home for Let It Crash.
- [Watchdog Timer](../watchdog-timer/): restarts a component that hangs rather than crashes.
- [Bulkhead](../bulkhead/): isolation of resources, which Let It Crash needs to contain failures.
- [Circuit Breaker](../circuit-breaker/): protects callers from a failing dependency while the dependency restarts.
- [Dead Letter Channel](../dead-letter-channel/): where poison messages go so they stop causing crashes.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): exposes restart counts and liveness to the platform supervisor.

## References and further reading

- Joe Armstrong, *Making reliable distributed systems in the presence of software errors*, PhD thesis, Royal Institute of Technology (KTH), Stockholm, 2003. <https://erlang.org/download/armstrong_thesis_2003.pdf>
- Joe Armstrong, *Programming Erlang: Software for a Concurrent World*, 2nd edition, Pragmatic Bookshelf, 2013. <https://pragprog.com/titles/jaerlang2/programming-erlang-2nd-edition/>
- Erlang/OTP documentation, "Supervisor Behaviour", OTP Design Principles. <https://www.erlang.org/doc/system/sup_princ.html>
- Erlang/OTP documentation, `supervisor` module reference. <https://www.erlang.org/doc/apps/stdlib/supervisor.html>
- Elixir documentation, `Supervisor`. <https://hexdocs.pm/elixir/Supervisor.html>
- George Candea and Armando Fox, "Crash-Only Software", 9th Workshop on Hot Topics in Operating Systems (HotOS IX), USENIX, 2003. <https://www.usenix.org/conference/hotos-ix/crash-only-software>
- Fred Hébert, *Learn You Some Erlang for Great Good!*, No Starch Press, 2013, chapter "Who Supervises The Supervisors?". <https://learnyousomeerlang.com/supervisors>
- Fred Hébert, "The Zen of Erlang", 2016. <https://ferd.ca/the-zen-of-erlang.html>
- Akka documentation, "Fault Tolerance". <https://doc.akka.io/docs/akka/current/typed/fault-tolerance.html>
