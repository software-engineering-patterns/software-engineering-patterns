---
title: Watchdog Timer
slug: watchdog-timer
category: resilience
kind: pattern
summary: Run a countdown that a healthy component must reset regularly; if the countdown ever reaches zero, assume the component is hung and take corrective action such as restarting it.
aliases:
  - Watchdog
  - Computer Operating Properly Timer
  - Dead Man's Switch
tags:
  - fault-tolerance
  - embedded-systems
  - liveness
  - self-healing
related:
  - supervisor-tree
  - heartbeat
  - timeout
  - health-endpoint-monitoring
  - let-it-crash
  - fail-fast
  - steady-state
---

# Watchdog Timer

## Summary

A watchdog timer is a countdown that the component it protects must keep resetting ("kicking" or "petting") as proof that it is still making progress. If the component hangs, deadlocks, or spins in a loop, the kicks stop, the timer expires, and the watchdog takes a fixed corrective action, usually a restart. It catches the failures that never produce an error: the ones where everything just stops.

## Also known as

Watchdog; COP (computer operating properly) timer on some microcontrollers; dead man's switch, by analogy with the railway control that stops a train when the driver lets go.

## Intent

Detect that a component has stopped making progress, without relying on that component to notice its own failure, and force it back into a known state automatically.

## Problem

A warehouse integration runs a Node.js worker that pulls paid orders from a database and exports them, in batches, to a third-party warehouse system. It works for weeks. Then one Saturday the warehouse API accepts a TCP connection and never answers, and the HTTP client in use has no read timeout. The worker's `await` never resolves. There is no exception, no crash, no log line. The process is up, its memory is flat, its CPU is idle, and a process manager that restarts crashed processes sees nothing wrong. Orders stop shipping until a customer complains on Monday.

The same shape appears everywhere. An [embedded system](https://en.wikipedia.org/wiki/Embedded_system) firmware loop hits a [deadlock](https://en.wikipedia.org/wiki/Deadlock) between two interrupts. A consumer blocks on a lock held by a thread that died. A tight loop over a malformed record never terminates. In each case, the component cannot report its own failure, because reporting would require the very progress it has lost. Something outside the stuck code path has to notice the silence.

## Context and forces

- **Hangs are silent.** Crashes produce exit codes and stack traces; hangs produce nothing. Exit-based supervision cannot see them.
- **A stuck component cannot diagnose itself.** Any check that runs on the same thread, loop, or lock as the stuck code is stuck too.
- **Recovery must be unconditional.** If the system is in an unknown state, the safest action is usually a reset to a known one, not a clever repair.
- **Timeouts are not everywhere.** You should put a [Timeout](../timeout/) on every remote call, but you will miss one, and a library will hide another. The watchdog is the safety net under the safety net.
- **False expirations are costly.** Restarting a healthy component that was merely slow throws away work and can cause its own outages.
- **The watchdog must be more reliable than what it watches.** A watchdog with complex logic is one more thing that can fail.

## Solution

Put a timer outside the protected code path, give it a timeout comfortably longer than the component's normal cycle, and require the component to reset it each time it completes a unit of real work. When the timer expires, perform a predetermined, simple action.

The participants are:

- **Watched component**: the loop, thread, process, or device being protected.
- **Kick (or heartbeat)**: the signal the component sends to reset the timer. The crucial design rule is that the kick must be evidence of *progress*. Kick after a batch completes, not from an independent background timer, which would keep kicking cheerfully while the main loop is deadlocked.
- **Watchdog**: the countdown and its timeout. It runs somewhere the component's failure cannot reach: a separate hardware circuit, a parent process, the init system, or an orchestrator.
- **Expiry action**: what happens on timeout. In hardware it is a processor reset. In software it is usually killing and restarting the process, sometimes after capturing diagnostics such as a core dump or a thread dump.

The pattern is deliberately dumb. It does not ask *why* the component stopped. It only knows that it did, and that a restart is the cheapest path back to a known state, which is the same reasoning behind [Let It Crash](../let-it-crash/).

Compare it with its neighbors. A [Timeout](../timeout/) bounds one operation from the inside. A [Heartbeat](../heartbeat/) lets peers in a distributed system detect that a node is gone, so they can route around it. A watchdog detects lack of progress in a component it owns and resets that component. A [Supervisor Tree](../supervisor-tree/) restarts components that exit; a watchdog turns a hang into an exit so the supervisor can act.

## Structure

```mermaid
sequenceDiagram
    participant W as Watched component
    participant D as Watchdog
    participant A as Expiry action
    W->>D: kick (batch done)
    Note over D: countdown reset to 30 s
    W->>D: kick (batch done)
    Note over D: countdown reset to 30 s
    Note over W: hangs on a call with no timeout
    Note over D: 30 s pass with no kick
    D->>A: expire
    A->>W: kill and restart
    W->>D: kick (first batch after restart)
```

The component kicks after each unit of real work. While it is healthy, the countdown never reaches zero. When it hangs, the kicks stop, and after the timeout the watchdog invokes the expiry action, which restarts the component from scratch. The watchdog does not need to understand the component's logic at all.

## Example

The watchdog has to live outside the event loop it protects: a timer on a blocked Node.js event loop never fires, and a timer on an event loop that is merely waiting on a hung promise would need the hung code's cooperation to do anything useful. Here the parent process is the watchdog, and the exporter runs as a forked child that sends a kick over the IPC channel after each completed batch.

```typescript
import { fork } from "node:child_process";
import { setTimeout as sleep } from "node:timers/promises";

export interface WatchdogOptions {
  name: string;
  timeoutMs: number;
  onExpire: (silentForMs: number) => void;
  now?: () => number;
}

export class WatchdogTimer {
  private timer: NodeJS.Timeout | undefined;
  private lastKickAt = 0;
  private readonly now: () => number;

  constructor(private readonly options: WatchdogOptions) {
    this.now = options.now ?? Date.now;
  }

  start(): void {
    this.kick();
  }

  kick(): void {
    this.lastKickAt = this.now();
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.expire(), this.options.timeoutMs);
  }

  stop(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  private expire(): void {
    this.timer = undefined;
    this.options.onExpire(this.now() - this.lastKickAt);
  }
}

interface KickMessage {
  type: "kick";
  exported: number;
}

function isKick(message: unknown): message is KickMessage {
  return typeof message === "object" && message !== null && (message as { type?: unknown }).type === "kick";
}
```

The parent forks the worker, arms the watchdog once the child is running, and kills the child with `SIGKILL` when the watchdog expires. A hung process may ignore `SIGTERM`, so the expiry action does not ask politely. The exit handler restarts the worker with a growing delay and gives up after repeated expirations, so that a permanently broken dependency produces an alert instead of an endless restart loop.

```typescript
const WORKER = new URL("./order-export-worker.js", import.meta.url);
const MAX_EXPIRIES_PER_HOUR = 5;
const expiries: number[] = [];

function runExporter(restartDelayMs = 1_000): void {
  const child = fork(WORKER);
  let expired = false;

  const watchdog = new WatchdogTimer({
    name: "order-exporter",
    timeoutMs: 30_000, // normal batch takes 1 to 5 s
    onExpire: (silentForMs) => {
      expired = true;
      console.error(`order-exporter silent for ${silentForMs} ms; killing pid ${child.pid}`);
      child.kill("SIGKILL");
    },
  });

  child.once("spawn", () => watchdog.start());
  child.on("message", (message: unknown) => {
    if (isKick(message)) watchdog.kick();
  });

  child.once("exit", async (code, signal) => {
    watchdog.stop();
    const now = Date.now();
    if (expired) expiries.push(now);
    while (expiries.length > 0 && now - expiries[0]! > 3_600_000) expiries.shift();

    if (expiries.length >= MAX_EXPIRIES_PER_HOUR) {
      console.error("order-exporter keeps hanging; giving up and exiting for the platform to handle");
      process.exit(1);
    }
    console.warn(`order-exporter exited (code ${code}, signal ${signal}); restarting in ${restartDelayMs} ms`);
    await sleep(restartDelayMs);
    runExporter(Math.min(restartDelayMs * 2, 60_000));
  });
}

runExporter();
```

The worker kicks only after a batch is durably exported. An idle poll that found nothing also counts as progress, because the loop completed a full cycle.

```typescript
interface PaidOrder {
  id: string;
  sku: string;
  quantity: number;
}

declare function claimNextBatch(limit: number): Promise<PaidOrder[]>;
declare function exportToWarehouse(orders: PaidOrder[]): Promise<void>;
declare function markExported(orderIds: string[]): Promise<void>;

async function exporterMain(): Promise<never> {
  for (;;) {
    const batch = await claimNextBatch(100);
    if (batch.length > 0) {
      await exportToWarehouse(batch);
      await markExported(batch.map((order) => order.id));
    }
    // Kick only after a full cycle of real work.
    process.send?.({ type: "kick", exported: batch.length } satisfies KickMessage);
    if (batch.length === 0) await sleep(2_000);
  }
}
```

If `exportToWarehouse` hangs forever, no kick arrives, and 30 seconds later the parent kills the child and starts a fresh one. If it throws, the child crashes, and the same exit handler restarts it. One mechanism covers both failure modes.

## When to use

- A component can hang without crashing: blocking I/O, locks, third-party libraries, firmware loops, long-running consumers.
- Restarting the component returns it to a good state, and work in flight is safe to redo (claimed jobs, [idempotent](https://en.wikipedia.org/wiki/Idempotence) operations).
- Nobody is watching in real time: unattended devices, overnight batch systems, remote installations.
- You already supervise exits, and you need the missing half: turning silent stalls into exits the supervisor can see.
- You run on a platform that offers a watchdog cheaply: systemd `WatchdogSec=`, Kubernetes liveness probes, a hardware watchdog on the board.

## When to not use

- The work has a legitimately unbounded or highly variable duration (a large report, a migration) and you cannot define a sensible progress signal inside it. Restarting it will only throw away hours of work.
- Restarting is unsafe: the component holds non-idempotent, half-applied side effects that a restart would duplicate or corrupt.
- You need to fix a specific slow call. Put a [Timeout](../timeout/) on that call; the watchdog is a backstop, not a substitute.
- You want to know whether a remote peer is alive in order to route around it. That is a [Heartbeat](../heartbeat/) and failure detection, not a watchdog.
- The hang is deterministic (the same record always triggers an infinite loop). A watchdog will restart into the same hang forever; quarantine the input instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Detects silent hangs that no exception or exit code reveals | A badly placed kick (from a background timer) hides exactly the hangs it should catch |
| Recovery is automatic and does not depend on the failed component | Too-short timeouts kill healthy but slow work; too-long ones leave outages running |
| Very simple mechanism, easy to reason about and to trust | Restarts lose in-memory state and in-flight work |
| Covers hangs from any cause, including ones you did not anticipate | Repeated expirations can mask a real bug unless you count and alert on them |
| Available at every layer: hardware, init system, orchestrator, parent process | Adds a process boundary or external dependency to make the watchdog independent |

The central tension is between detection speed and false positives. The timeout must be longer than the slowest normal cycle, with margin for garbage collection pauses and load spikes, yet short enough that a real hang does not linger. Measure the distribution of cycle times, set the timeout at a generous multiple of a high percentile, and make cycles shorter and more uniform (smaller batches, per-call timeouts) so that the gap between "slow" and "stuck" widens.

## Implementation notes

- **Kick from the critical path.** The kick must sit after the work it vouches for. If several loops must all be healthy, have each one report progress and kick only when all of them have reported since the last kick.
- **Independence is everything.** The watchdog cannot share the failure domain of the component. In Node.js, a timer in the same process cannot detect a blocked event loop; use a parent process, a worker thread, or the platform.
- **Windowed watchdogs.** Some hardware watchdogs also reject kicks that arrive *too early*, which catches a runaway loop that kicks constantly. You can apply the same idea in software by checking a minimum interval.
- **Capture evidence before killing.** If you can, request a heap snapshot, thread dump, or core dump on expiry so that the hang can be diagnosed later.
- **Count expirations.** An expiry is an incident signal. Emit a metric, and escalate (exit, page someone) when expirations repeat, the way a [Supervisor Tree](../supervisor-tree/) uses restart intensity.
- **Readiness is not liveness.** In Kubernetes, a liveness probe is a watchdog and restarts the container; a readiness probe only removes it from load balancing. Do not make a liveness probe depend on downstream services, or one database outage will restart every pod. See [Health Endpoint Monitoring](../health-endpoint-monitoring/).
- **Test by hanging.** Inject a fault that awaits a promise that never resolves, and assert that the watchdog fires, the process restarts, and the claimed work is retried.

## Known uses

- Hardware watchdog timers in microcontrollers and server baseboard management controllers, which reset the processor if firmware stops kicking them.
- The Linux kernel watchdog API (`/dev/watchdog`), which reboots the machine when the user-space daemon stops writing to the device.
- systemd's `WatchdogSec=` service setting: the service must send `WATCHDOG=1` through `sd_notify` within the interval, or systemd treats it as failed and applies its restart policy.
- Kubernetes liveness probes, which restart containers that stop answering.
- Erlang's `heart` module, which monitors the Erlang runtime from an external port program and restarts it when heartbeats stop.
- NASA's Mars Pathfinder lander in 1997, where a priority inversion caused a task to miss its deadline and a watchdog-style check triggered repeated system resets; engineers diagnosed it from Earth and patched it.

## Related patterns

- [Supervisor Tree](../supervisor-tree/): restarts components that exit; the watchdog converts hangs into exits it can see.
- [Heartbeat](../heartbeat/): liveness signals between peers in a distributed system, used to detect failure and trigger failover, not to reset the sender.
- [Timeout](../timeout/): bounds one operation from the inside; the watchdog is the outer backstop when a timeout is missing.
- [Health Endpoint Monitoring](../health-endpoint-monitoring/): exposes health for external checks, often consumed by a watchdog-like liveness probe.
- [Let It Crash](../let-it-crash/): shares the idea that resetting to a known state beats repairing an unknown one.
- [Fail Fast](../fail-fast/): a component that fails fast rarely needs a watchdog; one that can hang always does.
- [Steady State](../steady-state/): keeps a system running unattended, which watchdogs make practical.

## References and further reading

- Wikipedia, "Watchdog timer". <https://en.wikipedia.org/wiki/Watchdog_timer>
- Jack Ganssle, "Great Watchdog Timers For Embedded Systems", The Ganssle Group. A practical guide to designing watchdogs that actually catch failures.
- The Linux Kernel documentation, "The Linux Watchdog driver API". <https://docs.kernel.org/watchdog/watchdog-api.html>
- systemd documentation, `systemd.service` (see `WatchdogSec=`). <https://www.freedesktop.org/software/systemd/man/latest/systemd.service.html>
- systemd documentation, `sd_notify`. <https://www.freedesktop.org/software/systemd/man/latest/sd_notify.html>
- Kubernetes documentation, "Configure Liveness, Readiness and Startup Probes". <https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/>
- Erlang/OTP documentation, `heart`. <https://www.erlang.org/doc/apps/kernel/heart.html>
- Michael T. Nygard, *Release It! Design and Deploy Production-Ready Software*, 2nd edition, Pragmatic Bookshelf, 2018. Covers blocked threads and the stability patterns that contain them. <https://pragprog.com/titles/mnee2/release-it-second-edition/>
