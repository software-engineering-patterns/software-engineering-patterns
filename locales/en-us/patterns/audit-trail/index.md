---
title: Audit Trail
slug: audit-trail
category: security
kind: pattern
summary: Record who did what, to which resource, when, from where, and why, in an append-only, tamper-evident log that is kept separate from the data it describes.
aliases:
  - Audit Log
  - Audit Logging
tags:
  - accountability
  - non-repudiation
  - compliance
  - logging
  - forensics
related:
  - threat-modeling
  - structured-logging
  - log-aggregation
  - event-sourcing
  - correlation-identifier
  - separation-of-privilege
  - principle-of-least-privilege
  - transactional-outbox
---

# Audit Trail

## Summary

An audit trail is a chronological, append-only record of security-relevant actions: who did what, to which resource, when, from where, with what outcome, and ideally why. It exists so that someone can later reconstruct and prove what happened, whether that someone is an incident responder, an auditor, or a customer disputing a charge. A good audit trail is complete for the actions it covers, hard to alter without detection, and kept apart from the people and systems it watches.

## Also known as

Audit Log, Audit Logging, Activity Log. Cloud providers use names such as "audit logs" and "activity logs" for their own versions.

## Intent

Make actions attributable and provable after the fact, so that you can detect misuse, investigate incidents, meet regulatory obligations, and settle disputes, without trusting the memory or honesty of the people involved.

## Problem

A finance team notices that refunds for one week are 40% higher than usual. Most went through the support console. The ledger table shows each refund's amount, order, and a `updated_at` timestamp, and the application logs show HTTP requests to `POST /refunds` with status codes. That is all.

Now try to answer the questions the finance team asks. Which support agent issued refund 88231? The ledger row was updated twice; what were the previous values? Did the agent's manager approve the large ones, or did the agent change the approval flag directly in the admin tool? Were the application logs rotated away after 14 days? Could an engineer with database access have edited the rows and the logs? Nobody can say. The application logs were written for debugging, so they are sampled, unstructured, full of noise, retained briefly, and writable by the same service accounts that write the ledger. The ledger itself only holds current state.

This is the repudiation threat in STRIDE made real: someone performed an action and the system cannot prove who, or prove that the record is unaltered. The same gap hurts during a breach investigation (which accounts did the attacker touch?), in regulated industries that require records of access, and with customers who say "I never changed that setting."

## Context and forces

- **Accountability needs attribution.** An action is only auditable if it is tied to an authenticated identity, including the human behind a service or an impersonation session.
- **Insiders are part of the threat model.** Administrators, engineers, and support staff have legitimate access and can misuse it. The record must survive their attempts to cover tracks.
- **Completeness and atomicity matter.** If the business change commits but its audit record is lost, the trail lies by omission.
- **Volume and cost compete with coverage.** Recording every read of every row is expensive and buries the signal; recording too little misses the action you needed.
- **Audit data is sensitive itself.** It often contains personal data and must respect privacy law and retention limits, while also resisting deletion.
- **Regulation sets requirements.** Frameworks such as PCI DSS, HIPAA, SOX, and FDA 21 CFR Part 11 require audit records for specific actions and set retention expectations.
- **Debug logs are not audit logs.** Operational logs are optimized for engineers and change format often; audit records need a stable schema and a longer life.

## Solution

Treat audit records as a first-class data product with its own schema, write path, storage, and access controls.

Each **audit record** answers a fixed set of questions, in line with the guidance in NIST SP 800-92 and the OWASP Logging Cheat Sheet:

- **Who**: the authenticated actor (user, service, or API client), plus the real user behind any impersonation or delegated session.
- **What**: the action, named from a controlled vocabulary such as `refund.issued` or `role.granted`, and its outcome (success, denied, failed).
- **Which**: the target resource type and identifier, and for changes, the before and after values of the fields that matter.
- **When**: a trusted, synchronized timestamp in UTC.
- **Where**: source IP address, device or client, and the service that recorded it.
- **Why**: a reason, ticket, or approval reference when the action requires one.
- **Correlation**: a request or trace identifier linking the record to operational logs.

The **write path** records the audit entry atomically with the change it describes, either in the same database transaction or through a [Transactional Outbox](../transactional-outbox/), so neither can exist without the other. Denied attempts are recorded too; they are often the most interesting entries.

The **store** is append-only: no updates, no deletes except by an explicit retention process. Integrity comes from a combination of storage controls ([write once, read many](https://en.wikipedia.org/wiki/Write_once_read_many) buckets, object lock, a separate account) and cryptography, typically a [hash chain](https://en.wikipedia.org/wiki/Hash_chain) or [Merkle tree](https://en.wikipedia.org/wiki/Merkle_tree) so that any alteration or deletion breaks verification. This makes the log tamper-evident; it cannot make it tamper-proof against someone who controls everything, which is why anchoring periodic checkpoints somewhere else matters.

**Access** follows [Separation of Privilege](../separation-of-privilege/): the people who perform audited actions cannot modify or delete the trail, and reading it is itself audited.

The participants are the **audited service** (emits records), the **audit writer** (validates, enriches, chains, and stores), the **audit store**, the **verifier** (checks integrity on a schedule), and **consumers** (investigators, auditors, a [security information and event management](https://en.wikipedia.org/wiki/Security_information_and_event_management) (SIEM) system, and product features such as a customer-facing activity history).

## Structure

```mermaid
sequenceDiagram
    participant Agent as Support agent
    participant Svc as Refund service
    participant DB as Ledger DB
    participant AW as Audit writer
    participant Store as Audit store (append-only)
    participant Ver as Verifier
    Agent->>Svc: POST /refunds (reason, approval)
    Svc->>DB: begin transaction
    Svc->>DB: insert refund
    Svc->>AW: record(actor, action, target, before, after)
    AW->>Store: append entry with prevHash and hash
    Svc->>DB: commit
    Ver->>Store: periodically recompute chain
    Ver-->>Ver: alert on mismatch, publish checkpoint
```

The refund and its audit entry commit together. The writer links each entry to the previous one by hash. A verifier, running under different credentials, recomputes the chain and publishes the latest head hash to a separate system, so that rewriting history would require compromising both places.

## Example

This TypeScript audit writer uses a hash chain over a canonical serialization of each record. It runs inside the caller's database transaction so the record and the business change are atomic.

```typescript
import { createHash, randomUUID } from "node:crypto";

export type AuditOutcome = "success" | "denied" | "failed";

export interface AuditActor {
  type: "user" | "service" | "api-client";
  id: string;
  onBehalfOf?: string; // the user being impersonated or represented; id stays the real actor
}

export interface AuditInput {
  actor: AuditActor;
  action: string;           // controlled vocabulary, for example "refund.issued"
  target: { type: string; id: string };
  outcome: AuditOutcome;
  before?: Record<string, unknown>;
  after?: Record<string, unknown>;
  reason?: string;
  sourceIp?: string;
  correlationId: string;
}

export interface AuditEntry extends AuditInput {
  id: string;
  sequence: number;
  occurredAt: string; // ISO 8601, UTC
  prevHash: string;
  hash: string;
}

// The store exposes append and read only; there is no update or delete.
export interface AuditStore {
  lastEntry(): Promise<AuditEntry | undefined>;
  append(entry: AuditEntry): Promise<void>;
  readRange(fromSequence: number, toSequence: number): Promise<AuditEntry[]>;
}

const GENESIS = "0".repeat(64);

// Stable key order so the same record always hashes the same way.
function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value !== null && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonical(v)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function hashEntry(entry: Omit<AuditEntry, "hash">): string {
  return createHash("sha256").update(canonical(entry)).digest("hex");
}

export class AuditWriter {
  constructor(private readonly store: AuditStore, private readonly now: () => Date = () => new Date()) {}

  // Call with a store bound to the caller's transaction; concurrent writers
  // must be serialized (for example with a row lock on the chain head).
  async record(input: AuditInput): Promise<AuditEntry> {
    const previous = await this.store.lastEntry();
    const unsigned: Omit<AuditEntry, "hash"> = {
      ...input,
      id: randomUUID(),
      sequence: (previous?.sequence ?? 0) + 1,
      occurredAt: this.now().toISOString(),
      prevHash: previous?.hash ?? GENESIS,
    };
    const entry: AuditEntry = { ...unsigned, hash: hashEntry(unsigned) };
    await this.store.append(entry);
    return entry;
  }
}

export interface VerificationResult {
  ok: boolean;
  checked: number;
  brokenAt?: number;
  headHash?: string;
}

export async function verifyChain(store: AuditStore, from: number, to: number, expectedPrevHash = GENESIS): Promise<VerificationResult> {
  const entries = await store.readRange(from, to);
  let prevHash = expectedPrevHash;
  let expectedSequence = from;
  for (const entry of entries) {
    const { hash, ...unsigned } = entry;
    const gap = entry.sequence !== expectedSequence;
    if (gap || entry.prevHash !== prevHash || hashEntry(unsigned) !== hash) {
      return { ok: false, checked: entry.sequence - from, brokenAt: entry.sequence };
    }
    prevHash = hash;
    expectedSequence++;
  }
  return { ok: true, checked: entries.length, headHash: prevHash };
}
```

Here it is in the refund flow. The refund and its audit entry share one transaction, a denied attempt is recorded too, and a nightly job verifies the chain and publishes the head hash elsewhere.

```typescript
interface Session { userId: string; impersonatedBy?: string; ip: string; requestId: string; roles: string[] }
interface Tx { refunds: RefundRepository; audit: AuditStore }
interface RefundRepository {
  findOrder(orderId: string): Promise<{ id: string; totalCents: number; refundedCents: number } | undefined>;
  insertRefund(refund: { orderId: string; amountCents: number; issuedBy: string; reason: string }): Promise<string>;
}
declare function withTransaction<T>(work: (tx: Tx) => Promise<T>): Promise<T>;

export async function issueRefund(session: Session, orderId: string, amountCents: number, reason: string): Promise<string> {
  return withTransaction(async (tx) => {
    const audit = new AuditWriter(tx.audit);
    const actor: AuditActor = session.impersonatedBy
      ? { type: "user", id: session.impersonatedBy, onBehalfOf: session.userId }
      : { type: "user", id: session.userId };
    const base = { actor, target: { type: "order", id: orderId }, sourceIp: session.ip, correlationId: session.requestId, reason };

    const order = await tx.refunds.findOrder(orderId);
    if (!order) throw new Error(`Order ${orderId} not found`);

    const limit = session.roles.includes("refund-approver") ? Infinity : 50_000;
    if (amountCents > limit || order.refundedCents + amountCents > order.totalCents) {
      await audit.record({ ...base, action: "refund.issued", outcome: "denied", after: { amountCents } });
      return "denied";
    }

    const refundId = await tx.refunds.insertRefund({ orderId, amountCents, issuedBy: session.userId, reason });
    await audit.record({
      ...base,
      action: "refund.issued",
      outcome: "success",
      before: { refundedCents: order.refundedCents },
      after: { refundedCents: order.refundedCents + amountCents, refundId },
    });
    return refundId;
  });
}

// Nightly job, run with read-only credentials to the audit store.
declare const readOnlyAuditStore: AuditStore;
declare function publishCheckpoint(sequence: number, headHash: string): Promise<void>;
declare function alertSecurityTeam(message: string): Promise<void>;

export async function nightlyVerification(lastVerified: { sequence: number; hash: string }, head: number): Promise<void> {
  const result = await verifyChain(readOnlyAuditStore, lastVerified.sequence + 1, head, lastVerified.hash);
  if (!result.ok) {
    await alertSecurityTeam(`Audit chain broken at sequence ${result.brokenAt}`);
    return;
  }
  if (result.headHash) await publishCheckpoint(head, result.headHash);
}
```

A denied attempt returns normally instead of throwing, so its audit entry commits. If the code threw, the transaction would roll back and take the evidence of the attempt with it, a subtle and common bug.

## When to use

- Actions move money, change permissions, or expose personal, health, or financial data.
- Privileged users (administrators, support agents, on-call engineers) can act on other people's data, including through impersonation.
- Your threat model lists repudiation threats, or insider misuse is a credible risk.
- Regulation or contracts require records of access and change (for example PCI DSS, HIPAA, SOX, or SOC 2 audits).
- Customers need a trustworthy history, such as an organization activity log in a SaaS admin panel.
- You need forensic evidence to scope a breach: which accounts and records an attacker touched.

## When to not use

- As a replacement for operational logging, metrics, or tracing. Debugging belongs in [Structured Logging](../structured-logging/) and traces; putting stack traces in the audit trail ruins its signal.
- To record every read of every low-sensitivity record. Audit what matters; blanket capture creates cost and privacy liability without adding accountability.
- When you want the history to be the source of truth for state. That is [Event Sourcing](../event-sourcing/); an audit trail records actions alongside state rather than replacing it.
- For storing secrets, passwords, full card numbers, or tokens in the before and after values. Mask or omit them.
- When there is no plan to review, alert on, or retain the data. An audit trail nobody reads mostly satisfies a checkbox.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Makes actions attributable and disputes settleable | Adds a write to every audited action, often inside the transaction |
| Detects insider misuse and supports incident response | Tamper evidence needs key or checkpoint management outside the system |
| Satisfies regulatory and contractual record-keeping duties | Stores sensitive data that must itself be protected and eventually deleted |
| Deters misuse simply by existing | A single hash chain serializes writes and can become a bottleneck |
| Enables customer-facing activity history | Schema changes are hard once auditors rely on the format |

The central tension is between evidentiary strength and practicality. The strongest audit trail is synchronous, complete, cryptographically chained, anchored externally, and retained for years; it is also the slowest and most expensive to run. A practical design picks a clear scope (the actions your threat model says need non-repudiation), makes those records atomic with the change, and gets integrity from a mix of storage controls and periodic verification rather than per-record signatures. Be honest about which guarantee you actually provide: "tamper-evident given that the checkpoint store is not also compromised" is a real, useful property; "tamper-proof" usually is not.

## Implementation notes

- **Name actions from a fixed vocabulary.** `resource.verb` names (`user.login`, `role.granted`, `export.downloaded`) make queries and alerts reliable.
- **Record identity, not just a username.** Capture both the acting identity and the original user during impersonation, and the client ID for machine-to-machine calls.
- **Use trusted time.** Synchronize clocks and record UTC. A [Correlation Identifier](../correlation-identifier/) links audit entries to operational logs and traces.
- **Keep the trail out of reach of the audited.** Write to a separate store or account, give the application append-only permissions, and use object lock or WORM storage for archives, following [Principle of Least Privilege](../principle-of-least-privilege/).
- **Scale the chain.** A single global chain serializes writes. Partition chains by tenant or time window, or batch entries into Merkle trees with signed roots, as Certificate Transparency does.
- **Plan retention and privacy together.** Define how long each action type is kept. If personal data must be erasable, store it by reference or encrypted with a per-subject key that you can destroy, rather than deleting entries and breaking the chain.
- **Ship to monitoring.** Forward audit records through [Log Aggregation](../log-aggregation/) into a SIEM and alert on patterns such as bursts of denied actions or privilege grants outside business hours. OWASP lists insufficient logging and monitoring among its top web application risks.
- **Test it.** Assert in integration tests that each sensitive endpoint produces exactly one audit record with the expected fields, including on denial.

## Known uses

- AWS CloudTrail records API activity in AWS accounts and offers log file integrity validation using SHA-256 hashed, signed digest files.
- Google Cloud Audit Logs and the Azure Activity Log record administrative and data access operations in their respective clouds.
- The Linux Audit framework (`auditd`) records system calls and file access according to configured rules.
- pgAudit adds detailed session and object audit logging to PostgreSQL.
- GitHub provides organization and enterprise audit logs of administrative actions.
- Certificate Transparency (RFC 6962) runs public, append-only Merkle tree logs of issued TLS certificates, a large-scale tamper-evident audit trail.

## Related patterns

- [Threat Modeling](../threat-modeling/): identifies the repudiation threats and the actions that need auditing.
- [Structured Logging](../structured-logging/): operational logs for engineers; share the format ideas, but keep audit records separate in schema, storage, and retention.
- [Log Aggregation](../log-aggregation/): transports and centralizes logs; audit records often flow through it to a SIEM, but integrity must hold end to end.
- [Event Sourcing](../event-sourcing/): stores state as a sequence of events; it gives you history for free, but events describe domain facts, not necessarily who did them or why.
- [Transactional Outbox](../transactional-outbox/): a way to commit the audit record atomically with the change when the audit store is a separate system.
- [Correlation Identifier](../correlation-identifier/): ties an audit entry back to the request, trace, and logs around it.
- [Separation of Privilege](../separation-of-privilege/): the people who act should not be the people who can alter the record.
- [Principle of Least Privilege](../principle-of-least-privilege/): applications get append-only rights to the trail, nothing more.

## References and further reading

- Karen Kent and Murugiah Souppaya, *Guide to Computer Security Log Management*, NIST Special Publication 800-92, National Institute of Standards and Technology, 2006. <https://csrc.nist.gov/pubs/sp/800/92/final>
- Joint Task Force, *Security and Privacy Controls for Information Systems and Organizations*, NIST Special Publication 800-53 Revision 5, 2020. See the Audit and Accountability (AU) control family. <https://csrc.nist.gov/pubs/sp/800/53/r5/upd1/final>
- OWASP, "Logging Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html>
- OWASP, "A09:2021 Security Logging and Monitoring Failures", OWASP Top 10, 2021. <https://owasp.org/Top10/A09_2021-Security_Logging_and_Monitoring_Failures/>
- Martin Fowler, "Audit Log", martinfowler.com. <https://martinfowler.com/eaaDev/AuditLog.html>
- Bruce Schneier and John Kelsey, "Secure Audit Logs to Support Computer Forensics", *ACM Transactions on Information and System Security*, 1999.
- Scott A. Crosby and Dan S. Wallach, "Efficient Data Structures for Tamper-Evident Logging", 18th USENIX Security Symposium, 2009. <https://www.usenix.org/legacy/event/sec09/tech/full_papers/crosby.pdf>
- Ben Laurie, Adam Langley, and Emilia Kasper, "Certificate Transparency", RFC 6962, IETF, 2013. <https://www.rfc-editor.org/rfc/rfc6962>
- Amazon Web Services, "Validating CloudTrail log file integrity", AWS CloudTrail User Guide. <https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-log-file-validation-intro.html>
- Wikipedia, "Audit trail". <https://en.wikipedia.org/wiki/Audit_trail>
