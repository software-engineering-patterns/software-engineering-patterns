---
title: Scheduler Agent Supervisor
slug: scheduler-agent-supervisor
category: cloud
kind: pattern
summary: Coordinate a multi-step distributed operation with a scheduler that drives the steps, agents that call each remote service, and a supervisor that detects stuck or failed steps and recovers them.
aliases: []
tags:
  - workflow
  - orchestration
  - resilience
  - distributed-systems
related:
  - saga
  - compensating-transaction
  - process-manager
  - orchestration
  - leader-election
  - retry
  - supervisor-tree
  - lease
---

# Scheduler Agent Supervisor

## Summary

Scheduler Agent Supervisor splits the job of running a long, multi-step distributed operation into three roles. The scheduler works through the steps and records progress in a durable state store. Agents wrap the calls to each remote service. The supervisor runs independently, scans the state store for steps that have failed or stalled, and decides whether to retry them, undo the work done so far, or escalate to a person.

## Intent

Make a workflow that spans several remote services and resources recover automatically from transient failures, crashed workers, and hung calls, and finish consistently by either completing or cleanly undoing its work.

## Problem

A travel company sells packages that combine a flight, a hotel room, and a rental car. Booking a package means calling three partner APIs, each with its own latency, error modes, and maintenance windows, and then charging the customer's card.

The first version ran the whole booking inside one HTTP request handler. Most of the time it worked. Then the problems arrived. The hotel API sometimes took 90 seconds and the load balancer cut the request at 60, leaving a flight booked and nobody aware of it. A deployment restarted the booking service midway through a few hundred bookings; those customers ended up with a flight and a hotel but no car, and no record of which step had been reached. A partner returned a server error, the code threw, and the flight that had already been reserved stayed reserved until a support agent canceled it by hand days later.

Each failure had the same root: progress lived only in the memory of one process, so when that process died or gave up, nobody knew what had happened, and nobody was responsible for finishing or undoing the job.

## Context and forces

- **Remote steps fail independently.** Any partner can be slow, down, or return an error at any time.
- **Processes die.** Deployments, crashes, and scaling events kill workers in the middle of a task.
- **Some failures are transient, some are not.** A timeout deserves a retry; "room no longer available" does not.
- **Partial completion is costly.** A booked flight without a hotel costs the business money and confuses the customer.
- **There is no distributed transaction.** Partner APIs cannot take part in a [two-phase commit](https://en.wikipedia.org/wiki/Two-phase_commit_protocol); each step commits on its own.
- **Recovery logic must not duplicate work.** If a step's result was lost, retrying it must not book a second flight.

## Solution

Separate "doing the work" from "noticing that the work went wrong," and keep all progress in a durable state store that both can see.

- **Scheduler.** Receives a request, creates a state record for it, and runs its steps in order. Before each step it writes the step's status (for example, "processing") and a deadline, often called a complete-by time. After each step it records the outcome. If the scheduler crashes, its state record survives.
- **Agent.** Encapsulates the call to one remote service or resource: the protocol, authentication, a [Timeout](../timeout/), and an idempotency key so that a repeated call has no extra effect. There is usually one agent per external dependency. Agents report success or failure back to the scheduler, directly or through messages.
- **Supervisor.** Runs on a timer, separately from the scheduler. It looks for state records whose current step has failed or whose deadline has passed. For each one it decides what to do: re-run the step (by handing it back to the scheduler), or give up and start undoing completed steps through a [Compensating Transaction](../compensating-transaction/), or mark the task for human attention when retries are exhausted.
- **State store.** A durable record per task: the current step, each step's status, deadline, attempt count, and any data needed to undo it.

The deadline turns a silent hang into something the supervisor can see, and the attempt count stops the supervisor from retrying forever. Because both the scheduler and the supervisor may touch the same record, updates use [optimistic concurrency control](https://en.wikipedia.org/wiki/Optimistic_concurrency_control) or a [Lease](../lease/) on the record, so only one actor works on a task at a time. If you run several supervisor instances for availability, use [Leader Election](../leader-election/) or partition the records so that two supervisors never recover the same task.

## Structure

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Scheduler
    participant DB as State store
    participant A as Agent (hotel)
    participant H as Hotel API
    participant SV as Supervisor
    C->>S: Book package
    S->>DB: step=hotel, status=processing, completeBy=now+2m
    S->>A: Reserve room (idempotency key)
    A->>H: POST /reservations
    Note over S,A: Scheduler process crashes
    loop every 30 s
        SV->>DB: find processing steps past completeBy
    end
    SV->>DB: attempts+1, status=pending
    SV->>S: resume booking
    S->>A: Reserve room (same key)
    A->>H: POST /reservations (deduplicated)
    S->>DB: step=hotel, status=succeeded
```

The scheduler marks a step as processing with a deadline before calling the agent. If the scheduler dies, the record stays in "processing" past its deadline. The supervisor's next sweep finds it, increments the attempt count, and hands the task back to a scheduler instance. Because the agent sends the same idempotency key, the partner recognizes the repeated reservation and returns the original result rather than booking a second room. If the attempt limit is reached, the supervisor instead switches the task into compensation mode and the scheduler undoes completed steps in reverse order.

## Example

This TypeScript sketch keeps the roles separate. The state store and the agents are interfaces; in a real system the store would be a database table and the agents would wrap HTTP clients.

```typescript
type StepName = "flight" | "hotel" | "car" | "payment";
type StepStatus = "pending" | "processing" | "succeeded" | "failed" | "compensation-failed" | "compensated";
type TaskMode = "forward" | "compensating" | "completed" | "aborted" | "needs-attention";

interface StepState { status: StepStatus; attempts: number; completeBy?: number; result?: string; error?: string }

interface BookingTask {
  id: string;
  mode: TaskMode;
  steps: Record<StepName, StepState>;
  version: number;
}

interface TaskStore {
  get(id: string): Promise<BookingTask>;
  save(task: BookingTask): Promise<boolean>; // false if version changed underneath us
  findStalled(now: number): Promise<BookingTask[]>; // processing past completeBy, failed, or compensation-failed
}

interface Agent {
  execute(taskId: string, idempotencyKey: string): Promise<string>; // returns a confirmation reference
  compensate(taskId: string, reference: string): Promise<void>;
}

class PermanentFailure extends Error {}

const ORDER: StepName[] = ["flight", "hotel", "car", "payment"];

export class Scheduler {
  constructor(
    private readonly store: TaskStore,
    private readonly agents: Record<StepName, Agent>,
    private readonly stepTimeoutMs = 120_000,
    private readonly now: () => number = Date.now,
  ) {}

  async run(taskId: string): Promise<void> {
    let task = await this.store.get(taskId);
    if (task.mode === "compensating") return this.compensate(task);

    for (const step of ORDER) {
      if (task.steps[step].status === "succeeded") continue;

      task.steps[step] = { ...task.steps[step], status: "processing", completeBy: this.now() + this.stepTimeoutMs };
      if (!(await this.commit(task))) return; // someone else owns the task now
      task = await this.store.get(taskId);

      try {
        const ref = await this.agents[step].execute(task.id, `${task.id}:${step}`);
        task.steps[step] = { ...task.steps[step], status: "succeeded", result: ref };
      } catch (error) {
        task.steps[step] = { ...task.steps[step], status: "failed", error: String(error) };
        if (error instanceof PermanentFailure) task.mode = "compensating";
        await this.commit(task);
        if (task.mode === "compensating") return this.compensate(await this.store.get(taskId));
        return; // transient: leave it for the supervisor
      }
      if (!(await this.commit(task))) return;
      task = await this.store.get(taskId);
    }
    task.mode = "completed";
    await this.commit(task);
  }

  private async compensate(task: BookingTask): Promise<void> {
    for (const step of [...ORDER].reverse()) {
      const state = task.steps[step];
      if (!["succeeded", "compensation-failed"].includes(state.status) || !state.result) continue;
      try {
        await this.agents[step].compensate(task.id, state.result); // must be idempotent too
      } catch (error) {
        task.steps[step] = { ...state, status: "compensation-failed", error: String(error) };
        await this.commit(task);
        return; // still compensating: the supervisor will resume it
      }
      task.steps[step] = { ...state, status: "compensated" };
      await this.commit(task);
      task = await this.store.get(task.id);
    }
    task.mode = "aborted";
    await this.commit(task);
  }

  private async commit(task: BookingTask): Promise<boolean> {
    const saved = await this.store.save({ ...task, version: task.version + 1 });
    return saved;
  }
}
```

The supervisor never calls a partner. It only reads the state, decides, and hands work back:

```typescript
export class Supervisor {
  constructor(
    private readonly store: TaskStore,
    private readonly resume: (taskId: string) => Promise<void>, // for example, enqueue a "resume" message
    private readonly maxAttempts = 3,
    private readonly now: () => number = Date.now,
  ) {}

  async sweep(): Promise<void> {
    for (const task of await this.store.findStalled(this.now())) {
      if (task.mode !== "forward" && task.mode !== "compensating") continue; // finished or escalated
      const step = ORDER.find((s) => ["processing", "failed", "compensation-failed"].includes(task.steps[s].status));
      if (!step) continue;
      const state = task.steps[step];
      const attempts = state.attempts + 1;

      if (task.mode === "compensating") {
        // Compensation itself stalled: retry it, then ask a human.
        if (attempts > this.maxAttempts) task.mode = "needs-attention";
      } else if (attempts > this.maxAttempts) {
        task.mode = "compensating";
      }
      // A step awaiting compensation keeps its status so the scheduler knows to undo it.
      task.steps[step] = { ...state, status: state.status === "compensation-failed" ? state.status : "pending", attempts };

      const saved = await this.store.save({ ...task, version: task.version + 1 });
      if (saved && task.mode !== "needs-attention") await this.resume(task.id);
      if (saved && task.mode === "needs-attention") console.error(`booking ${task.id} needs manual recovery at step ${step}`);
    }
  }
}

declare const store: TaskStore;
declare const agents: Record<StepName, Agent>;
declare function enqueueResume(taskId: string): Promise<void>;
declare function isLeader(): Promise<boolean>; // see Leader Election

const scheduler = new Scheduler(store, agents);
const supervisor = new Supervisor(store, enqueueResume);

// Scheduler instances consume "start" and "resume" messages.
export const onBookingMessage = (taskId: string) => scheduler.run(taskId);

// Only the elected leader sweeps, every 30 seconds.
setInterval(async () => {
  if (await isLeader()) await supervisor.sweep();
}, 30_000);
```

The important property is that every recovery path goes through the state store. Nothing depends on the original process being alive, and every agent call carries a stable idempotency key, so the supervisor can resume any task as often as it needs without double-booking.

## When to use

- A business operation spans several remote services or resources that cannot share a transaction.
- Steps can fail transiently, and you want automatic retries without a person watching.
- Workers can crash or be redeployed midway, and the operation must survive that.
- Partial completion is unacceptable, so failed operations must be undone through compensation.
- You need visibility into where each long-running operation is and why it is stuck.

## When to not use

- The work is a single call or a short sequence inside one database transaction. A [Retry](../retry/) around it is enough.
- A durable workflow engine is available to you. Products in that space implement the scheduler, state store, timers, and recovery for you; writing your own is rarely worth it.
- The steps are naturally independent reactions to events, with no central coordinator. [Choreography](../choreography/) may fit better.
- Steps cannot be made idempotent and cannot be compensated. The supervisor's retries will cause duplicates, and nothing can repair them.
- The latency budget is tight and synchronous. Supervisor sweeps add seconds or minutes to recovery.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Survives worker crashes, because progress lives in a durable store | Three roles, a state store, and timers to build, deploy, and monitor |
| Turns hangs into detectable timeouts with explicit recovery | Recovery is delayed by the supervisor's sweep interval |
| Separates retry and compensation policy from the business steps | Every agent call and compensation must be idempotent |
| Gives a clear, queryable record of every task's progress | The supervisor itself must be made highly available without double recovery |
| Bounds retries and escalates to humans when automation gives up | Complex to test: failures at every step, in every mode, with races |

The central tension is between autonomy and control. Letting each scheduler run freely keeps the happy path simple and fast; adding a supervisor that can step in at any time gives you reliable recovery but introduces a second actor touching the same state, with the races and coordination that implies. Keep the supervisor's job narrow: it should only detect, decide, and hand back, never perform business steps itself. Use versioned writes or leases on every state change, and make the sweep interval and step deadlines reflect how long each partner normally takes.

## Implementation notes

- **Write before you call.** Record "processing" with a deadline before invoking an agent. Writing after the call leaves a window where a crash loses all trace of the attempt.
- **Pick deadlines per step.** A payment authorization and a hotel reservation have very different normal durations. One global timeout either stalls recovery or triggers it too early.
- **Use stable idempotency keys.** Derive them from the task ID and step name, as the example does, so retries and resumes are safe. See [Idempotency Key](../idempotency-key/).
- **Classify failures.** Transient errors go back to the supervisor for retry; permanent ones (invalid card, no availability) go straight to compensation.
- **Compensations can fail too.** Treat them as steps with their own retries and a final escalation to a person.
- **Run the supervisor redundantly but singly.** Use leader election or a lease, or partition tasks among supervisors by ID.
- **Prefer messages over direct calls.** Having the supervisor post a "resume" message, rather than calling a scheduler instance, lets any healthy instance pick the task up.
- **Test with fault injection.** Kill the scheduler between every pair of steps in tests, and make agents fail and hang, then assert that every task ends completed or aborted.

## Known uses

- Microsoft's *Cloud Design Patterns* guidance (2014) introduced the pattern, and the Azure Architecture Center maintains it.
- Durable workflow engines such as Azure Durable Functions, AWS Step Functions, and Temporal package the same roles: a durable record of progress, timers for step deadlines, automatic retries, and hooks for compensation.
- Erlang/OTP supervisors apply the supervisor idea to processes: a supervisor watches workers and restarts them by policy, as described in Joe Armstrong's work on reliable systems.

## Related patterns

- [Saga](../saga/): the transaction model this pattern often implements; Scheduler Agent Supervisor is one concrete, orchestrated way to run a saga and recover it.
- [Compensating Transaction](../compensating-transaction/): what the scheduler runs when a task must be undone.
- [Process Manager](../process-manager/): a messaging pattern for routing through multiple steps with central state; it lacks the separate supervisor role.
- [Orchestration](../orchestration/): the general style of a central coordinator; this pattern adds explicit failure detection and recovery.
- [Leader Election](../leader-election/): ensures only one supervisor instance recovers a given task.
- [Retry](../retry/): handles fast, in-call retries; the supervisor handles slow, out-of-band ones after a process has given up or died.
- [Supervisor Tree](../supervisor-tree/): restarts crashed processes in a hierarchy; this pattern supervises business tasks rather than processes.
- [Lease](../lease/): time-bound ownership of a task record, so a crashed owner's work can be safely taken over.

## References and further reading

- Microsoft, "Scheduler Agent Supervisor pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/scheduler-agent-supervisor>
- Alex Homer, John Sharp, Larry Brader, Masashi Narumoto, and Trent Swanson, *Cloud Design Patterns: Prescriptive Architecture Guidance for Cloud Applications*, Microsoft patterns & practices, 2014. <https://learn.microsoft.com/en-us/previous-versions/msp-n-p/dn568099(v=pandp.10)>
- Microsoft, "Compensating Transaction pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/compensating-transaction>
- Microsoft, "Leader Election pattern", Azure Architecture Center. <https://learn.microsoft.com/en-us/azure/architecture/patterns/leader-election>
- Hector Garcia-Molina and Kenneth Salem, "Sagas", *Proceedings of the 1987 ACM SIGMOD International Conference on Management of Data*, ACM, 1987. <https://doi.org/10.1145/38713.38742>
- Gregor Hohpe and Bobby Woolf, "Process Manager", in *Enterprise Integration Patterns*, Addison-Wesley, 2003. <https://www.enterpriseintegrationpatterns.com/patterns/messaging/ProcessManager.html>
- Chris Richardson, "Pattern: Saga", microservices.io. <https://microservices.io/patterns/data/saga.html>
- Joe Armstrong, *Making Reliable Distributed Systems in the Presence of Software Errors*, PhD thesis, Royal Institute of Technology (KTH), Stockholm, 2003.
- Erlang/OTP documentation, "Supervisor Behaviour". <https://www.erlang.org/doc/system/sup_princ.html>
