---
title: Supervisor Tree
slug: supervisor-tree
category: resilience
kind: pattern
summary: Arrange processes in a hierarchy where each supervisor watches its children, restarts them by a declared strategy when they fail, and escalates to its own parent when restarts stop helping.
aliases:
  - Supervision Tree
  - Supervision Hierarchy
tags:
  - fault-tolerance
  - erlang
  - actors
  - process-management
related:
  - let-it-crash
  - watchdog-timer
  - actor-model
  - bulkhead
  - scheduler-agent-supervisor
  - health-endpoint-monitoring
  - fail-fast
---

# Supervisor Tree

## Summary

A supervisor tree organizes the moving parts of a program into a hierarchy. Workers do the real work; supervisors do nothing except start workers, notice when they die, and restart them according to a declared strategy. When a supervisor restarts a child too often in too short a time, it gives up, shuts down its own subtree, and lets its parent supervisor decide what to do next.

## Also known as

Supervision tree, supervision hierarchy. In Erlang and Elixir code you will often see "the supervision tree" used to mean the whole process structure of an application.

## Intent

Contain failures to the smallest part of the system that can be reset to a known good state, recover automatically by restarting that part, and escalate in a controlled way when local recovery does not work.

## Problem

Picture an order service that runs inside one long-lived Node.js process. It holds a persistent connection to a payment gateway, a worker that charges cards using that connection, a worker that syncs inventory counts every few seconds, and a worker that prints shipping labels. Each of these is a loop with its own state.

One night the payment gateway drops the connection. The charge worker, which holds a reference to the old connection, starts throwing on every iteration. Somebody added a `try/catch` around the loop body a year ago, so the worker logs an error every 500 milliseconds and never recovers. Meanwhile, a bug in the label printer causes an unhandled rejection that silently ends its loop. The process is still up, the health check still answers, and two of four subsystems are dead.

The usual fixes make it worse. Wrapping every call in defensive error handling spreads recovery logic through business code, and that logic is rarely tested. Restarting the whole process on any error throws away the healthy inventory worker along with the broken ones. What you want is a structure that knows which parts depend on each other, restarts the broken part (and only the parts that depend on it), and stops trying when restarting clearly is not fixing anything.

## Context and forces

- **Most production faults are transient.** Joe Armstrong's work on [Erlang](https://en.wikipedia.org/wiki/Erlang_(programming_language)) observed that many bugs that survive testing are timing-dependent; restarting the failing component from a clean state usually makes them go away.
- **Recovery code is error-prone.** Code that tries to repair corrupted in-memory state is hard to write and harder to test. Throwing the state away and starting over is simpler.
- **Components depend on each other.** A worker that uses a connection must restart when the connection restarts, or it will hold a stale reference.
- **Restarts can loop forever.** A component that crashes on startup because a config file is wrong will crash again on every restart and burn CPU while spamming logs.
- **Some failures need a bigger reset.** If restarting a worker does not help, restarting the group around it, or the whole node, might.
- **Shutdown order matters.** Dependents should stop before the things they depend on, and start after them.

## Solution

Split every program into two kinds of components. **Workers** do the business work and are allowed to fail. **Supervisors** contain no business logic; they start a fixed list of children, watch for their exit, and apply a policy when one exits. Because a supervisor is itself a child of another supervisor, the result is a tree whose leaves are workers and whose root is the application.

Each supervisor declares:

- **A restart strategy** that decides which children restart when one fails:
  - *one-for-one*: restart only the child that failed. Use it when children are independent.
  - *one-for-all*: stop and restart every child. Use it when the children are tightly coupled and only make sense together.
  - *rest-for-one*: restart the failed child and every child started after it. Use it when later children depend on earlier ones, which is why the order of the child list matters.
- **A restart type per child**: *permanent* children are always restarted, *transient* children are restarted only after an abnormal exit, and *temporary* children are never restarted.
- **A restart intensity**: at most N restarts within a period of T. If the limit is exceeded, the supervisor stops all its children and exits with an error, which its own parent sees as a child crash.
- **A shutdown order**: children start in list order and stop in reverse order.

The participants are:

- **Worker**: a process, actor, task, or loop with a start operation and an observable exit.
- **Supervisor**: holds child specifications, the strategy, and the intensity counter.
- **Child specification**: how to start a child, its identity, and its restart type.
- **Root supervisor**: the top of the tree; if it gives up, the whole application exits and the operating system, container orchestrator, or a [Watchdog Timer](../watchdog-timer/) takes over.

The tree is the mechanism that makes [Let It Crash](../let-it-crash/) safe. Let It Crash is the philosophy ("do not write defensive recovery code in workers, crash instead"); the supervisor tree is the structure that guarantees a crash is noticed and handled by someone.

## Structure

```mermaid
graph TD
    Root["order-service (one-for-one)"]
    Pay["payments (rest-for-one)"]
    Ful["fulfillment (one-for-one)"]
    Conn["gateway-connection (permanent)"]
    Charge["charge-worker (permanent)"]
    Inv["inventory-sync (permanent)"]
    Label["label-printer (transient)"]
    Root --> Pay
    Root --> Ful
    Pay --> Conn
    Pay --> Charge
    Ful --> Inv
    Ful --> Label
```

If the gateway connection dies, the payments supervisor (rest-for-one) restarts the connection and then the charge worker that depends on it; fulfillment never notices. If the label printer crashes, only it restarts. If the gateway connection crashes four times in a minute, the payments supervisor exceeds its intensity, stops its subtree, and fails; the root then restarts the whole payments subtree once, and if that keeps failing, the root itself gives up and the process exits so that the platform can replace it.

## Example

Node.js has no built-in supervisors, but the idea translates cleanly to asynchronous loops. Each child exposes a promise that settles when it exits and a way to stop it. The supervisor serializes its reactions to exits so that two simultaneous crashes cannot interleave restarts.

```typescript
type RestartType = "permanent" | "transient" | "temporary";
type Strategy = "one-for-one" | "one-for-all" | "rest-for-one";

export interface RunningChild {
  readonly exited: Promise<void>; // resolves on normal exit, rejects on crash
  stop(): Promise<void>;
}

export interface ChildSpec {
  id: string;
  restart: RestartType;
  start(): Promise<RunningChild>;
}

export interface SupervisorOptions {
  name: string;
  strategy: Strategy;
  maxRestarts: number; // restart intensity...
  periodMs: number;    // ...within this window
  children: ChildSpec[];
  log?: (message: string) => void;
  now?: () => number;
}

export class RestartIntensityExceeded extends Error {
  constructor(supervisor: string, cause: unknown) {
    super(`Supervisor "${supervisor}" exceeded its restart intensity`, { cause });
    this.name = "RestartIntensityExceeded";
  }
}

export class Supervisor {
  private readonly running = new Map<string, RunningChild>();
  private restartTimes: number[] = [];
  private shuttingDown = false;
  private reactions: Promise<void> = Promise.resolve();
  private finish: () => void = () => {};
  private fail: (error: Error) => void = () => {};
  private readonly now: () => number;
  private readonly log: (message: string) => void;

  constructor(private readonly options: SupervisorOptions) {
    this.now = options.now ?? Date.now;
    this.log = options.log ?? (() => {});
  }

  /** Lets this supervisor be supervised by another one. */
  asChild(restart: RestartType = "permanent"): ChildSpec {
    return { id: this.options.name, restart, start: () => this.start() };
  }

  async start(): Promise<RunningChild> {
    this.shuttingDown = false;
    this.restartTimes = [];
    const exited = new Promise<void>((resolve, reject) => {
      this.finish = resolve;
      this.fail = reject;
    });
    for (const spec of this.options.children) await this.startChild(spec);
    return { exited, stop: () => this.shutdown() };
  }

  private async startChild(spec: ChildSpec): Promise<void> {
    const child = await spec.start();
    this.running.set(spec.id, child);
    child.exited.then(
      () => this.enqueue(() => this.onExit(spec, child, false, undefined)),
      (error: unknown) => this.enqueue(() => this.onExit(spec, child, true, error)),
    );
  }

  private enqueue(reaction: () => Promise<void>): void {
    this.reactions = this.reactions.then(reaction);
  }

  private async onExit(spec: ChildSpec, child: RunningChild, crashed: boolean, error: unknown): Promise<void> {
    // Ignore exits we caused ourselves while stopping or restarting children.
    if (this.shuttingDown || this.running.get(spec.id) !== child) return;
    this.running.delete(spec.id);
    this.log(`[${this.options.name}] ${spec.id} ${crashed ? `crashed: ${String(error)}` : "exited"}`);

    const shouldRestart = spec.restart === "permanent" || (spec.restart === "transient" && crashed);
    if (!shouldRestart) return;

    if (!this.withinIntensity()) {
      await this.giveUp(new RestartIntensityExceeded(this.options.name, error));
      return;
    }

    const affected = this.affectedBy(spec);
    try {
      for (const s of [...affected].reverse()) await this.stopChild(s.id);
      for (const s of affected) {
        if (s === spec || s.restart !== "temporary") await this.startChild(s);
      }
    } catch (startError) {
      await this.giveUp(new RestartIntensityExceeded(this.options.name, startError));
    }
  }

  private withinIntensity(): boolean {
    const now = this.now();
    this.restartTimes = this.restartTimes.filter((t) => now - t < this.options.periodMs);
    this.restartTimes.push(now);
    return this.restartTimes.length <= this.options.maxRestarts;
  }

  private affectedBy(failed: ChildSpec): ChildSpec[] {
    const children = this.options.children;
    switch (this.options.strategy) {
      case "one-for-one":
        return [failed];
      case "one-for-all":
        return children;
      case "rest-for-one":
        return children.slice(children.indexOf(failed));
    }
  }

  private async stopChild(id: string): Promise<void> {
    const child = this.running.get(id);
    if (!child) return;
    this.running.delete(id); // delete first so its exit is not treated as a crash
    await child.stop();
  }

  private async stopAll(): Promise<void> {
    this.shuttingDown = true;
    for (const spec of [...this.options.children].reverse()) await this.stopChild(spec.id);
  }

  private async shutdown(): Promise<void> {
    await this.stopAll();
    this.finish();
  }

  private async giveUp(reason: Error): Promise<void> {
    this.log(`[${this.options.name}] giving up: ${reason.message}`);
    await this.stopAll();
    this.fail(reason); // the parent sees this as a crash of this subtree
  }
}
```

Workers are ordinary loops. This helper turns a periodic job into a child; an uncaught error ends the loop, rejects `exited`, and lets the supervisor decide what happens next.

```typescript
const pause = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => { clearTimeout(timer); resolve(); }, { once: true });
  });

function periodicWorker(
  id: string,
  restart: RestartType,
  intervalMs: number,
  tick: (signal: AbortSignal) => Promise<void>,
): ChildSpec {
  return {
    id,
    restart,
    async start() {
      const controller = new AbortController();
      const exited = (async () => {
        while (!controller.signal.aborted) {
          await tick(controller.signal); // no try/catch: a failure ends the worker
          await pause(intervalMs, controller.signal);
        }
      })();
      return {
        exited,
        async stop() {
          controller.abort();
          await exited.catch(() => {});
        },
      };
    },
  };
}

interface GatewayConnection {
  readonly closed: Promise<void>;
  charge(orderId: string, amountCents: number): Promise<void>;
  close(): Promise<void>;
}
declare function openGatewayConnection(): Promise<GatewayConnection>;
declare function nextPendingCharge(): Promise<{ orderId: string; amountCents: number } | undefined>;
declare function syncInventoryCounts(signal: AbortSignal): Promise<void>;
declare function printQueuedLabels(signal: AbortSignal): Promise<void>;

let gateway: GatewayConnection | undefined;

const gatewayConnection: ChildSpec = {
  id: "gateway-connection",
  restart: "permanent",
  async start() {
    const connection = await openGatewayConnection();
    gateway = connection;
    return {
      exited: connection.closed.then(() => { throw new Error("gateway connection closed"); }),
      stop: () => connection.close(),
    };
  },
};

const chargeWorker = periodicWorker("charge-worker", "permanent", 500, async () => {
  if (!gateway) throw new Error("no gateway connection");
  const pending = await nextPendingCharge();
  if (pending) await gateway.charge(pending.orderId, pending.amountCents);
});

const payments = new Supervisor({
  name: "payments",
  strategy: "rest-for-one", // charge-worker depends on gateway-connection
  maxRestarts: 3,
  periodMs: 60_000,
  children: [gatewayConnection, chargeWorker],
  log: console.log,
});

const fulfillment = new Supervisor({
  name: "fulfillment",
  strategy: "one-for-one",
  maxRestarts: 5,
  periodMs: 60_000,
  children: [
    periodicWorker("inventory-sync", "permanent", 5_000, syncInventoryCounts),
    periodicWorker("label-printer", "transient", 1_000, printQueuedLabels),
  ],
  log: console.log,
});

const root = new Supervisor({
  name: "order-service",
  strategy: "one-for-one",
  maxRestarts: 2,
  periodMs: 300_000,
  children: [payments.asChild(), fulfillment.asChild()],
  log: console.log,
});

const app = await root.start();
app.exited.then(
  () => process.exit(0),
  (error: unknown) => {
    console.error("root supervisor gave up; exiting so the platform restarts us", error);
    process.exit(1);
  },
);
process.once("SIGTERM", () => void app.stop());
```

Notice what is missing from the workers: no retry loops, no reconnect logic, no "is the connection still valid?" checks. The charge worker assumes a healthy connection and crashes if it is not; the rest-for-one strategy guarantees it is restarted after a fresh connection exists. The root's exit is a deliberate last step: when local recovery has failed, the process ends and the next layer (systemd, Kubernetes, or a cloud autoscaling group) restarts it.

## When to use

- A long-running process hosts several independent or loosely dependent activities: consumers, pollers, connection holders, schedulers.
- Failures are mostly transient, so a clean restart of one component usually fixes the problem.
- You run on a platform with cheap, isolated processes or actors (Erlang, Elixir, Akka) where supervision is the native idiom.
- Some components depend on others and must be restarted together, in order.
- You want recovery policy declared in one place instead of scattered through `catch` blocks.

## When to not use

- The program is a short-lived request handler or a batch job; let the caller or the scheduler retry the whole thing.
- Workers share mutable in-memory state, so restarting one leaves the others with a corrupted view. Fix the coupling first, or treat the group as one-for-all.
- Failures are deterministic (bad configuration, schema mismatch). Restarting will only loop; fail fast at startup and alert instead.
- The runtime cannot actually isolate a crash. In a single JavaScript process, a worker that leaks memory or blocks the event loop takes everyone down; supervision inside the process cannot help, and you need process-level isolation or a [Watchdog Timer](../watchdog-timer/).
- A single external process manager (systemd, Kubernetes) already restarts the one thing your process does. A second layer adds little.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Recovery logic lives in one declarative place, out of business code | Restarts hide bugs if nobody looks at crash logs and restart metrics |
| Failures are contained to the smallest restartable subtree | Requires a runtime or discipline where crashes are isolated and observable |
| Dependency-aware restarts (rest-for-one, one-for-all) avoid stale references | Choosing strategies and intensities takes real thought about dependencies |
| Restart intensity stops infinite crash loops and escalates | State held in a worker is lost on restart unless persisted elsewhere |
| Shutdown order is explicit and predictable | Deep trees make the escalation path harder to reason about |

The central tension is between self-healing and visibility. A tree that restarts things quietly keeps the system up, which is the point, but it can also keep a serious bug hidden for months while a worker crashes every ten minutes. Treat every restart as a signal: emit a metric per child and per supervisor, alert on rising restart rates, and keep restart intensities low enough that a genuinely broken component escalates to a visible failure rather than flapping forever.

## Implementation notes

- **Order children deliberately.** Start dependencies first. Rest-for-one only works if the list order reflects real dependencies.
- **Keep supervisors dumb.** A supervisor that does business work can crash for business reasons, and then nothing is supervising its children.
- **Tune intensity per level.** Lower levels can tolerate more restarts; the root should tolerate very few. OTP's defaults (one restart in five seconds) are deliberately strict.
- **Add backoff for external dependencies.** Restarting a connection holder instantly against a down database just hammers it. Akka's backoff supervisors and Elixir libraries add delays; in your own code, wait with [Exponential Backoff with Jitter](../exponential-backoff-with-jitter/) before restarting children that talk to the network.
- **Persist what must survive.** Anything a worker must not lose belongs in a database, a durable queue, or the supervisor's child specification arguments, not in worker memory.
- **Make stop bounded.** OTP lets each child declare a shutdown timeout before it is killed. Give your `stop()` implementations a [Timeout](../timeout/) too, or one stuck child blocks the whole restart.
- **Test by killing.** Write tests that crash each child and assert which siblings restarted. Inject the clock, as the example does, to test intensity without sleeping.

## Known uses

- Erlang/OTP's `supervisor` behavior, the original, with one_for_one, one_for_all, rest_for_one, and simple_one_for_one strategies plus intensity and period settings.
- Elixir's `Supervisor` and `DynamicSupervisor` modules, built on OTP.
- Akka (and Apache Pekko) actor supervision, where a parent actor decides whether a failed child resumes, restarts, or stops.
- systemd unit dependencies with `Restart=`, `StartLimitBurst=`, and `StartLimitIntervalSec=` express a flat, operating-system-level version of the same policy.
- Kubernetes restarts failed containers with exponential backoff (`CrashLoopBackOff`), acting as the outermost supervisor for a process tree.

## Related patterns

- [Let It Crash](../let-it-crash/): the philosophy that supervisor trees make safe; workers crash, supervisors recover.
- [Watchdog Timer](../watchdog-timer/): catches components that hang without crashing, which a supervisor watching for exits would never notice.
- [Actor Model](../actor-model/): the concurrency model where supervision hierarchies are most natural.
- [Bulkhead](../bulkhead/): isolates resources so one failure cannot starve others; subtrees are a structural form of bulkheads.
- [Scheduler Agent Supervisor](../scheduler-agent-supervisor/): a cloud pattern that supervises the steps of a distributed workflow, not long-lived processes.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): the external view of whether the tree's root is alive and useful.
- [Fail Fast](../fail-fast/): workers should fail fast and loudly so the supervisor can act.

## References and further reading

- Joe Armstrong, *Making reliable distributed systems in the presence of software errors*, PhD thesis, Royal Institute of Technology (KTH), Stockholm, 2003. The foundational description of supervision trees. <https://erlang.org/download/armstrong_thesis_2003.pdf>
- Joe Armstrong, *Programming Erlang: Software for a Concurrent World*, 2nd edition, Pragmatic Bookshelf, 2013. <https://pragprog.com/titles/jaerlang2/programming-erlang-2nd-edition/>
- Erlang/OTP documentation, "Supervisor Behaviour", OTP Design Principles. <https://www.erlang.org/doc/system/sup_princ.html>
- Erlang/OTP documentation, `supervisor` module reference. <https://www.erlang.org/doc/apps/stdlib/supervisor.html>
- Elixir documentation, "Supervisor". <https://hexdocs.pm/elixir/Supervisor.html>
- Akka documentation, "Fault Tolerance". <https://doc.akka.io/libraries/akka-core/current/typed/fault-tolerance.html>
- Fred Hebert, *Learn You Some Erlang for Great Good!*, No Starch Press, 2013, chapter "Who Supervises The Supervisors?". <https://learnyousomeerlang.com/supervisors>
- Fred Hebert, "The Zen of Erlang", 2016. <https://ferd.ca/the-zen-of-erlang.html>
