---
title: Two-Phase Commit
slug: two-phase-commit
category: distributed-systems
kind: pattern
summary: Make a transaction that spans several resources atomic by first asking every participant to prepare and promise, then telling all of them to commit only if every one said yes.
aliases:
  - 2PC
  - Atomic Commitment Protocol
tags:
  - distributed-systems
  - transactions
  - atomicity
  - consistency
related:
  - saga
  - compensating-transaction
  - transactional-outbox
  - write-ahead-log
  - paxos
  - idempotency-key
  - timeout
  - distributed-lock
---

# Two-Phase Commit

## Summary

Two-Phase Commit (2PC) lets several independent resources, such as two databases or a database and a message broker, commit one transaction atomically: either every participant applies the change or none does. A coordinator first asks each participant to prepare, which means making the change durable but not yet visible and promising to commit if asked. Only when every participant votes yes does the coordinator record a commit decision and tell everyone to finish.

## Also known as

2PC, atomic commitment protocol. The X/Open XA standard is the most widespread interface for it, so many developers know it as "XA transactions".

## Intent

Guarantee [atomic commit](https://en.wikipedia.org/wiki/Atomic_commit) across multiple participants that each control their own data, so a failure at any point leaves the system either fully committed or fully rolled back, never half and half.

## Problem

An order service writes an order row to its orders database and decrements stock in a separate inventory database. Both must happen, or neither. If the service commits the order and then crashes before updating inventory, you have sold stock you may not have. If it updates inventory first and then the order insert fails, you have phantom reservations that nobody will ever ship.

Each database is happy to provide a local transaction. The trouble is the gap between the two commits. You cannot commit both at exactly the same instant, and any process, network link, or disk can fail in that gap. Trying harder (retry the second commit, add a cleanup job) narrows the window but does not close it, and every cleanup job is a new place for bugs.

What you want is a way to get every participant into a state where it can still go either way but has guaranteed it will not fail to commit, and then make a single, durable decision that everyone follows.

## Context and forces

- **Each resource enforces its own atomicity.** A database can roll back its own changes, but knows nothing about the other database's state.
- **Any participant can veto.** A constraint violation, a deadlock, or a full disk can make one participant unable to commit.
- **Failures happen between steps.** Crashes and network partitions can occur after some participants have acted and before others have.
- **Locks are expensive.** Holding row locks while waiting for other systems blocks concurrent transactions.
- **Recovery must be automatic.** After a crash, a participant must be able to find out what was decided without a human.
- **Availability competes with consistency.** A protocol that waits for every participant stops making progress when any one is unreachable.

## Solution

Introduce a **coordinator** (also called the transaction manager) and split commit into two phases.

**Phase 1, prepare (voting).** The coordinator sends `prepare` to every participant. Each participant does all the work that could fail: it checks constraints, acquires locks, and writes the changes and a "prepared" record to its [Write-Ahead Log](../write-ahead-log/). If that succeeds, it votes yes, which is a promise: from now on it will commit if told to, even after a crash. If anything fails, it votes no and rolls back.

**Decision.** If every vote is yes, the coordinator durably logs "commit" for this transaction. If any vote is no, or a participant does not answer within a [Timeout](../timeout/), it logs "abort". Writing this record is the instant the transaction commits; everything before it can still be undone.

**Phase 2, commit or abort (completion).** The coordinator sends the decision to every participant and keeps resending until each one acknowledges. Participants apply or discard their prepared changes, release locks, and acknowledge. When all have acknowledged, the coordinator can forget the transaction.

The participants are:

- **Coordinator**: drives the protocol, keeps a durable decision log, and re-drives decisions after a crash.
- **Participants (resource managers)**: databases, brokers, or services that can prepare, commit, and abort a transaction identified by a global transaction ID.
- **Transaction log**: durable records of prepared states (on participants) and decisions (on the coordinator).
- **Application**: starts the global transaction, does work against each participant, and asks the coordinator to commit.

The weak spot is the window after a participant votes yes and before it hears the decision. In that window it is **in doubt**: it cannot commit on its own (someone else might have voted no) and cannot abort on its own (the coordinator might already have logged commit). If the coordinator is down, the participant must wait, holding its locks. This is why 2PC is called a [blocking](https://en.wikipedia.org/wiki/Blocking_(computing)) protocol.

## Structure

```mermaid
sequenceDiagram
    participant App as Order service
    participant C as Coordinator
    participant O as Orders DB
    participant I as Inventory DB
    App->>C: commit(tx-81)
    C->>O: prepare(tx-81)
    C->>I: prepare(tx-81)
    O-->>C: yes (prepared, locks held)
    I-->>C: yes (prepared, locks held)
    Note over C: durably log COMMIT tx-81
    C->>O: commit(tx-81)
    C->>I: commit(tx-81)
    O-->>C: ack
    I-->>C: ack
    Note over C: forget tx-81
```

The application has already done its writes inside each participant's local transaction, tagged with `tx-81`. Phase 1 turns each of those local transactions into a durable, prepared state. The coordinator's log write is the commit point. Phase 2 is just delivery of a decision that can no longer change, which is why it is retried until it succeeds.

## Example

Real systems usually rely on XA support in a database driver or transaction manager. The example below shows the protocol itself, which helps when you integrate participants that only expose prepare, commit, and abort operations, for example two PostgreSQL databases using `PREPARE TRANSACTION`.

```typescript
type TxId = string;
type Decision = "commit" | "abort";

interface Participant {
  readonly name: string;
  prepare(txId: TxId): Promise<boolean>; // true = vote yes, durably prepared
  commit(txId: TxId): Promise<void>;     // must be idempotent
  abort(txId: TxId): Promise<void>;      // must be idempotent
}

interface DecisionLog {
  record(txId: TxId, decision: Decision, participants: string[]): Promise<void>;
  markDone(txId: TxId): Promise<void>;
  pending(): Promise<{ txId: TxId; decision: Decision; participants: string[] }[]>;
}

const withTimeout = <T>(work: Promise<T>, ms: number): Promise<T> =>
  Promise.race([
    work,
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error(`timed out after ${ms} ms`)), ms)),
  ]);

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class TwoPhaseCoordinator {
  constructor(
    private readonly participants: ReadonlyMap<string, Participant>,
    private readonly log: DecisionLog,
    private readonly prepareTimeoutMs = 5_000,
  ) {}

  async commit(txId: TxId, names: string[]): Promise<Decision> {
    const votes = await Promise.allSettled(
      names.map((n) => withTimeout(this.participant(n).prepare(txId), this.prepareTimeoutMs)),
    );
    const allYes = votes.every((v) => v.status === "fulfilled" && v.value);
    const decision: Decision = allYes ? "commit" : "abort";

    // The commit point: once this write is durable, the outcome is fixed.
    await this.log.record(txId, decision, names);
    await this.complete(txId, decision, names);
    return decision;
  }

  // Run on startup: finish every transaction that was decided but not fully delivered.
  async recover(): Promise<void> {
    for (const { txId, decision, participants } of await this.log.pending()) {
      await this.complete(txId, decision, participants);
    }
  }

  private async complete(txId: TxId, decision: Decision, names: string[]): Promise<void> {
    await Promise.all(names.map((n) => this.deliver(this.participant(n), txId, decision)));
    await this.log.markDone(txId);
  }

  private async deliver(p: Participant, txId: TxId, decision: Decision): Promise<void> {
    for (let attempt = 0; ; attempt++) {
      try {
        await (decision === "commit" ? p.commit(txId) : p.abort(txId));
        return;
      } catch (error) {
        // Phase 2 cannot give up: the decision is final. Back off and try again.
        console.warn(`${decision} ${txId} on ${p.name} failed (attempt ${attempt + 1})`, error);
        await sleep(Math.min(30_000, 200 * 2 ** attempt));
      }
    }
  }

  private participant(name: string): Participant {
    const p = this.participants.get(name);
    if (!p) throw new Error(`unknown participant ${name}`);
    return p;
  }
}
```

A participant backed by PostgreSQL maps directly onto the protocol. The application first does its writes on a dedicated connection inside `BEGIN`, then the coordinator drives the rest:

```typescript
interface SqlConnection { query(sql: string, params?: unknown[]): Promise<{ rowCount: number }> }

class PostgresParticipant implements Participant {
  constructor(readonly name: string, private readonly db: SqlConnection) {}

  async prepare(txId: TxId): Promise<boolean> {
    try {
      await this.db.query(`PREPARE TRANSACTION '${txId}'`); // txId is generated by us, never user input
      return true;
    } catch {
      return false; // PostgreSQL has already rolled the transaction back
    }
  }

  async commit(txId: TxId): Promise<void> {
    await this.ignoreMissing(`COMMIT PREPARED '${txId}'`);
  }

  async abort(txId: TxId): Promise<void> {
    await this.ignoreMissing(`ROLLBACK PREPARED '${txId}'`);
  }

  // A retried commit after a lost ack finds nothing to do; treat that as success.
  private async ignoreMissing(sql: string): Promise<void> {
    try {
      await this.db.query(sql);
    } catch (error) {
      if ((error as { code?: string }).code !== "42704") throw error; // undefined_object
    }
  }
}

// Usage inside the order service
async function placeOrder(orderId: string, sku: string, qty: number, orders: SqlConnection, inventory: SqlConnection) {
  const txId = `order-${orderId}`;
  await orders.query("BEGIN");
  await inventory.query("BEGIN");
  try {
    await orders.query("INSERT INTO orders (id, sku, qty) VALUES ($1, $2, $3)", [orderId, sku, qty]);
    const { rowCount } = await inventory.query(
      "UPDATE stock SET on_hand = on_hand - $2 WHERE sku = $1 AND on_hand >= $2", [sku, qty]);
    if (rowCount === 0) throw new Error("insufficient stock");
  } catch (error) {
    await Promise.all([orders.query("ROLLBACK"), inventory.query("ROLLBACK")]);
    throw error;
  }
  return coordinator.commit(txId, ["orders", "inventory"]);
}

declare const coordinator: TwoPhaseCoordinator;
```

Two details carry the correctness. The coordinator writes its decision before sending phase 2 and replays pending decisions on startup, so a coordinator crash cannot leave participants with conflicting outcomes. And commit and abort are [idempotent](https://en.wikipedia.org/wiki/Idempotence), so redelivering a decision after a lost acknowledgment is safe.

## When to use

- A single business operation must update several transactional resources atomically, and an intermediate state visible to others is unacceptable.
- All participants are under your control, sit close together on a reliable network, and support prepare, commit, and abort (XA databases, PostgreSQL prepared transactions, transactional brokers).
- Transactions are short, so holding locks across the two round trips is tolerable.
- You are building the internals of a distributed database, where each shard is itself a fault-tolerant replicated group and the coordinator's state is replicated too.

## When to not use

- Participants are independent services owned by different teams, or third-party APIs. They rarely support prepare, and coupling their availability is a bad bargain. Use a [Saga](../saga/) with [Compensating Transaction](../compensating-transaction/) steps.
- You only need to update a database and publish an event. A [Transactional Outbox](../transactional-outbox/) gets you atomicity with one local transaction.
- Transactions are long-running (minutes, human approval). Holding locks that long freezes the system.
- High availability matters more than immediate consistency. One unreachable participant blocks every transaction it is part of.
- You need nodes to agree on a value despite failures, rather than to unanimously accept a change. That is consensus, the job of [Paxos](../paxos/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Strong atomicity across independent resources | Blocking: participants in doubt hold locks until the coordinator returns |
| Application code looks like ordinary transactions | At least two round trips and several forced log writes per commit |
| Well standardized (XA) and supported by mature databases | Throughput limited by the slowest participant |
| Clear recovery semantics from durable logs | Availability is the product of every participant's availability |
| No compensating logic to write or test | Heuristic decisions by operators can break atomicity |

The central tension is between atomicity and availability. 2PC gives you all-or-nothing outcomes by making every participant wait on every other one and on the coordinator. Within one data center and one team's databases, that is often a good deal. Across services, organizations, or regions, the coupling and the blocking usually cost more than the consistency is worth, and patterns that accept temporary inconsistency, such as sagas and outboxes, win.

## Implementation notes

- **Log before you send.** The coordinator's decision must be durable before any participant hears it. Participants must durably record "prepared" before voting yes.
- **Make phase 2 idempotent and relentless.** Decisions are retried until acknowledged; participants must treat a repeated commit or abort as a no-op. An [Idempotency Key](../idempotency-key/) style transaction ID makes this natural.
- **Presumed abort.** If the coordinator has no record of a transaction, the answer is abort. This optimization, from the R* system, lets the coordinator skip logging aborts.
- **Watch for orphaned prepared transactions.** A prepared transaction whose coordinator vanished holds locks forever. Monitor for them (PostgreSQL lists them in `pg_prepared_xacts`) and have a runbook.
- **Avoid heuristic outcomes.** Some transaction managers let an operator force an in-doubt transaction to commit or abort. That breaks atomicity if the guess is wrong; use it only with full knowledge of the coordinator's log.
- **Make the coordinator fault-tolerant.** The coordinator is the single point of blocking. Distributed databases replicate its state with consensus; Gray and Lamport's Paxos Commit removes the blocking window altogether.
- **Three-phase commit is not a fix in practice.** [Three-phase commit](https://en.wikipedia.org/wiki/Three-phase_commit_protocol) avoids blocking only under assumptions (bounded delays, no partitions) that real networks violate.

## Known uses

- The X/Open XA specification, implemented by Java's JTA transaction managers and by Microsoft Distributed Transaction Coordinator (MSDTC).
- PostgreSQL exposes participant operations directly through `PREPARE TRANSACTION`, `COMMIT PREPARED`, and `ROLLBACK PREPARED`; MySQL offers `XA` statements.
- Google Spanner runs two-phase commit across Paxos-replicated groups for transactions that span shards.
- Apache Kafka's transactions use a transaction coordinator and commit markers in a two-phase scheme to make writes across partitions atomic.
- CockroachDB uses a two-phase commit variant (parallel commits) on top of Raft-replicated ranges.

## Related patterns

- [Saga](../saga/): splits a long transaction into local steps with compensations; gives up isolation and atomicity to avoid blocking.
- [Compensating Transaction](../compensating-transaction/): the undo step a saga runs instead of 2PC's rollback.
- [Transactional Outbox](../transactional-outbox/): avoids 2PC between a database and a broker by writing the message in the same local transaction.
- [Write-Ahead Log](../write-ahead-log/): how participants and coordinators make prepared states and decisions durable.
- [Paxos](../paxos/): consensus tolerates minority failures; 2PC requires unanimity. They combine in Paxos Commit and in Spanner.
- [Idempotency Key](../idempotency-key/): makes the retried phase 2 messages safe.
- [Timeout](../timeout/): turns a silent participant into an abort vote in phase 1.
- [Distributed Lock](../distributed-lock/): prepared participants effectively hold locks on behalf of a remote coordinator, with similar liveness risks.

## References and further reading

- Jim Gray, "Notes on Data Base Operating Systems", in *Operating Systems: An Advanced Course*, Lecture Notes in Computer Science 60, Springer, 1978. The classic description of two-phase commit. <https://doi.org/10.1007/3-540-08755-9_9>
- Jim Gray and Andreas Reuter, *Transaction Processing: Concepts and Techniques*, Morgan Kaufmann, 1992.
- Jim Gray and Leslie Lamport, "Consensus on Transaction Commit", *ACM Transactions on Database Systems*, 2006. <https://doi.org/10.1145/1132863.1132867>
- C. Mohan, Bruce Lindsay, and Ron Obermarck, "Transaction Management in the R* Distributed Database Management System", *ACM Transactions on Database Systems*, 1986. Introduces presumed abort and presumed commit. <https://doi.org/10.1145/7239.7266>
- Unmesh Joshi, *Patterns of Distributed Systems*, Addison-Wesley, 2023. Includes the Two-Phase Commit pattern. <https://martinfowler.com/articles/patterns-of-distributed-systems/two-phase-commit.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017, chapter 9, "Consistency and Consensus". <https://dataintensive.net/>
- PostgreSQL documentation, "PREPARE TRANSACTION". <https://www.postgresql.org/docs/current/sql-prepare-transaction.html>
- Chris Richardson, "Pattern: Saga", microservices.io. <https://microservices.io/patterns/data/saga.html>
- Wikipedia, "Two-phase commit protocol". <https://en.wikipedia.org/wiki/Two-phase_commit_protocol>
