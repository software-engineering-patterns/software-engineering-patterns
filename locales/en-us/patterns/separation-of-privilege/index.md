---
title: Separation of Privilege
slug: separation-of-privilege
category: security
kind: pattern
summary: Require two or more independent conditions, held by different people, programs, or credentials, before a sensitive action is allowed, so no single failure or betrayal is enough.
aliases:
  - Two-person rule
  - Dual control
  - Four-eyes principle
tags:
  - saltzer-schroeder
  - access-control
  - insider-threat
  - approvals
related:
  - principle-of-least-privilege
  - privilege-separation
  - multi-factor-authentication
  - defense-in-depth
  - complete-mediation
  - audit-trail
  - role-based-access-control
  - policy-enforcement-point
---

# Separation of Privilege

## Summary

Separation of privilege makes a sensitive action depend on two or more independent conditions instead of one. A large refund needs a second approver, a production key needs shares from several custodians, a merge to the main branch needs a reviewer who is not the author. Because the conditions are held by different parties, one stolen password, one careless click, or one dishonest insider is no longer enough to do damage.

## Also known as

Two-person rule, dual control, four-eyes principle. Auditors usually say "segregation of duties" or [separation of duties](https://en.wikipedia.org/wiki/Separation_of_duties) when they apply the same idea to business processes, and the military version is the [two-man rule](https://en.wikipedia.org/wiki/Two-man_rule) used for nuclear weapons.

## Intent

Ensure that no single key, person, program, or credential is sufficient to perform an action whose misuse would be costly, so that compromising the system requires independent failures to line up at the same time.

## Problem

Picture the support console of an online retailer. Support agents can issue refunds, which is reasonable: most refunds are small, and making customers wait annoys them. One agent discovers that nothing stops them from refunding a $4,000 order to a card they control, marking the ticket resolved, and moving on. Nobody notices for three months. When finance finally reconciles the numbers, the audit log shows that the same account requested, justified, and executed every one of the refunds.

You could fix this with [least privilege](../principle-of-least-privilege/) by taking refund rights away from agents, but then every legitimate large refund waits for a manager, and the manager becomes a single, overloaded point of trust. A phished manager account is now worth more to an attacker than ever.

Jerome Saltzer and Michael Schroeder described the way out in 1975: "a protection mechanism that requires two keys to unlock it is more robust and flexible than one that allows access to the presenter of only a single key." Their reasoning is that once the two keys are held by different parties, "no single accident, deception, or breach of trust is sufficient to compromise the protected information." The agent can still start the refund. A second person, who did not start it, has to agree to the exact same refund before money moves.

## Context and forces

- **Some actions are rare and expensive to get wrong.** Moving money, deleting customer data, rotating root keys, and deploying to production all deserve more ceremony than reading a dashboard.
- **Insiders and stolen credentials look the same.** Once an attacker has a valid session, every single-key check passes. A second, independent key raises the bar.
- **Friction costs real money.** Each extra approval delays work. If every action needs two people, people approve without looking.
- **The keys must be truly independent.** Two approvals from one person, or two "people" backed by one shared account, give you the cost of the pattern with none of the benefit.
- **Approvals go stale.** A colleague who agreed to refund $40 did not agree to refund $4,000, and a manager who approved on Monday may have left the company by Friday.
- **Colluders exist.** Two keys stop one bad actor, not two who cooperate. The pattern raises the cost of abuse; it does not make abuse impossible.

## Solution

Identify the actions where a single compromised party could cause serious harm. For each one, define a policy that names the independent conditions required and who may supply them. Then enforce that policy at the point where the action executes, not only in the user interface.

The participants are:

- **Requester**: the principal who proposes the action. The request is the first key.
- **Approvers**: principals who supply the additional keys. They must be distinct from the requester and from each other, and must hold the right role at the moment the action runs.
- **Pending action**: an immutable record of exactly what was proposed, with a digest that approvals are bound to, so nobody can change the amount after approval.
- **Dual-control gate**: the component that records requests and approvals, checks the policy, and executes the action once and only once.
- **Audit trail**: an append-only record of who requested, who approved, and what ran, so the separation is visible after the fact.

The "keys" do not have to be people. Saltzer and Schroeder note that the principle applies "to any situation in which two or more conditions must be met before access should be permitted." A deployment that needs both a passing build signature and a human approval, or a secret that needs shares from three of five custodians, are separation of privilege too.

Keep this pattern distinct from its neighbors. [Privilege Separation](../privilege-separation/) splits a program into processes with different privileges, so a bug in the parser cannot touch the private key; it is about the structure of code, not about requiring several independent approvals. [Multi-Factor Authentication](../multi-factor-authentication/) asks one person for several proofs of identity; it makes impersonation harder but still lets that one person act alone. Separation of privilege asks for several parties.

## Structure

```mermaid
sequenceDiagram
    participant Agent as Requester (agent)
    participant Gate as Dual-control gate
    participant Lead as Approver (finance)
    participant Pay as Payments API
    participant Log as Audit trail
    Agent->>Gate: request(refund)
    Gate->>Log: requested, digest D
    Gate-->>Lead: notify pending action
    Lead->>Gate: approve(id, digest D)
    Gate->>Gate: check distinct, role, digest, MFA
    Gate->>Log: approved by Lead
    Agent->>Gate: execute(id)
    Gate->>Gate: re-check policy at execution time
    Gate->>Pay: refund(payload)
    Gate->>Log: executed
```

The requester proposes an action and the gate freezes it, computing a digest of the payload. The approver sees the same payload and approves that digest, not an action ID that could later point at something else. At execution, the gate checks the policy again, because roles can be revoked between approval and execution, and then runs the action once.

## Example

This gate protects large refunds in a support console. Refunds under $500 go straight through; larger ones need a finance approver who is not the requester and who has passed multi-factor authentication recently.

```typescript
import { createHash, randomUUID } from "node:crypto";

type Role = "support-agent" | "finance-approver";

export interface Principal {
  id: string;
  roles: ReadonlySet<Role>;
  lastMfaAt?: Date;
}

export interface PrincipalDirectory {
  lookup(id: string): Promise<Principal | undefined>;
}

export interface AuditLog {
  record(event: { actionId: string; type: string; actor: string; detail?: string }): Promise<void>;
}

interface Approval {
  approverId: string;
  approvedAt: Date;
  payloadDigest: string;
}

type ActionStatus = "pending" | "executed" | "failed" | "expired";

export interface PendingAction<T> {
  readonly id: string;
  readonly payload: Readonly<T>;
  readonly payloadDigest: string;
  readonly requestedBy: string;
  readonly requestedAt: Date;
  approvals: Approval[];
  status: ActionStatus;
}

export interface DualControlPolicy {
  requiredApprovals: number; // approvals in addition to the requester
  approverRole: Role;
  maxAgeMs: number;          // pending actions expire
  mfaFreshnessMs: number;    // approvers must have passed MFA recently
}

export class DualControlError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "DualControlError";
  }
}

function digestOf(payload: object): string {
  // Sorted keys give a stable encoding for flat payloads.
  const canonical = JSON.stringify(payload, Object.keys(payload).sort());
  return createHash("sha256").update(canonical).digest("hex");
}

export class DualControlGate<T extends object> {
  private readonly actions = new Map<string, PendingAction<T>>();

  constructor(
    private readonly policy: DualControlPolicy,
    private readonly directory: PrincipalDirectory,
    private readonly audit: AuditLog,
    private readonly now: () => Date = () => new Date(),
  ) {}

  async request(requester: Principal, payload: T): Promise<PendingAction<T>> {
    const frozen = Object.freeze(structuredClone(payload));
    const action: PendingAction<T> = {
      id: randomUUID(),
      payload: frozen,
      payloadDigest: digestOf(frozen),
      requestedBy: requester.id,
      requestedAt: this.now(),
      approvals: [],
      status: "pending",
    };
    this.actions.set(action.id, action);
    await this.audit.record({ actionId: action.id, type: "requested", actor: requester.id, detail: action.payloadDigest });
    return action;
  }

  async approve(actionId: string, approver: Principal, digestShownToApprover: string): Promise<void> {
    const action = this.pending(actionId);
    if (approver.id === action.requestedBy) throw new DualControlError("You cannot approve your own request.");
    if (!approver.roles.has(this.policy.approverRole)) throw new DualControlError("Approver lacks the required role.");
    if (action.approvals.some((a) => a.approverId === approver.id)) throw new DualControlError("Already approved by this person.");
    if (digestShownToApprover !== action.payloadDigest) throw new DualControlError("The request changed since you reviewed it.");
    if (!approver.lastMfaAt || this.now().getTime() - approver.lastMfaAt.getTime() > this.policy.mfaFreshnessMs) {
      throw new DualControlError("Re-authenticate with MFA before approving.");
    }
    action.approvals.push({ approverId: approver.id, approvedAt: this.now(), payloadDigest: action.payloadDigest });
    await this.audit.record({ actionId, type: "approved", actor: approver.id });
  }

  async execute(actionId: string, executor: Principal, run: (payload: Readonly<T>) => Promise<void>): Promise<void> {
    const action = this.pending(actionId);
    const valid = new Set<string>();
    for (const approval of action.approvals) {
      // Re-check at execution time: roles can be revoked after approval.
      const current = await this.directory.lookup(approval.approverId);
      if (
        current?.roles.has(this.policy.approverRole) &&
        current.id !== action.requestedBy &&
        approval.payloadDigest === action.payloadDigest
      ) {
        valid.add(current.id);
      }
    }
    if (valid.size < this.policy.requiredApprovals) {
      throw new DualControlError(`Needs ${this.policy.requiredApprovals} approvals, has ${valid.size}.`);
    }
    action.status = "executed"; // claim before running so a double click cannot run it twice
    try {
      await run(action.payload);
      await this.audit.record({ actionId, type: "executed", actor: executor.id });
    } catch (error) {
      action.status = "failed";
      await this.audit.record({ actionId, type: "failed", actor: executor.id, detail: String(error) });
      throw error;
    }
  }

  private pending(actionId: string): PendingAction<T> {
    const action = this.actions.get(actionId);
    if (!action) throw new DualControlError("Unknown action.");
    if (action.status !== "pending") throw new DualControlError(`Action is ${action.status}.`);
    if (this.now().getTime() - action.requestedAt.getTime() > this.policy.maxAgeMs) {
      action.status = "expired";
      throw new DualControlError("Action expired; submit it again.");
    }
    return action;
  }
}
```

Here is the gate wired into the refund flow. The threshold keeps everyday refunds fast and reserves the second key for the cases that matter.

```typescript
interface RefundRequest {
  orderId: string;
  amountCents: number;
  currency: string;
  reason: string;
}

declare const directory: PrincipalDirectory;
declare const auditLog: AuditLog;
declare const payments: { refund(request: Readonly<RefundRequest>): Promise<void> };
declare function notifyFinance(actionId: string, digest: string): Promise<void>;

const LARGE_REFUND_CENTS = 50_000;

const largeRefunds = new DualControlGate<RefundRequest>(
  { requiredApprovals: 1, approverRole: "finance-approver", maxAgeMs: 24 * 60 * 60 * 1000, mfaFreshnessMs: 15 * 60 * 1000 },
  directory,
  auditLog,
);

export async function requestRefund(agent: Principal, refund: RefundRequest): Promise<string> {
  if (refund.amountCents < LARGE_REFUND_CENTS) {
    await payments.refund(refund);
    return "refunded";
  }
  const action = await largeRefunds.request(agent, refund);
  await notifyFinance(action.id, action.payloadDigest);
  return `awaiting approval (${action.id})`;
}

// Called from the finance reviewer's session after they have read the refund details.
export async function approveAndRun(reviewer: Principal, actionId: string, digestOnScreen: string): Promise<void> {
  await largeRefunds.approve(actionId, reviewer, digestOnScreen);
  await largeRefunds.execute(actionId, reviewer, (refund) => payments.refund(refund));
}
```

Three details carry the security. The approval is bound to a digest of the payload, so the requester cannot change the amount after approval. The requester can never count as an approver. And the gate re-reads the approver's roles at execution time, which is [Complete Mediation](../complete-mediation/) applied to the approval itself. In production the pending actions live in a database with a unique constraint or conditional update on the status column, so two servers cannot execute the same action.

## When to use

- Actions that move money, grant access, or destroy data above a meaningful threshold.
- Changes to production systems: deployments, infrastructure changes, database migrations, feature flags that touch billing.
- Management of root secrets, signing keys, and break-glass accounts.
- Regulated processes where auditors expect segregation of duties, such as payments, payroll, and financial reporting.
- Any operation where an insider or a single stolen session could cause harm you could not undo.

## When to not use

- Routine, reversible, low-value actions. A second approver for a $5 refund teaches people to click "approve" blindly.
- Teams too small to have two independent people for every shift. A rule that blocks the only on-call engineer at 3 a.m. will be bypassed, and the bypass will be worse than no rule.
- As a substitute for authentication or authorization. Two approvals from unverified sessions are two guesses.
- Time-critical safety actions, such as stopping a runaway job, where a single person must be able to act immediately. Use a break-glass path with loud alerts and after-the-fact review instead.
- When both keys end up controlled by the same party in practice, such as a team whose members routinely approve each other's work without reading it.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No single compromised account or insider can complete the action | Adds latency to every protected action |
| Makes collusion necessary, which is harder and more detectable | Rubber-stamp approvals give a false sense of safety |
| Creates a natural audit trail of who agreed to what | Needs enough independent people with the right roles |
| Catches honest mistakes, not only malice | Approval workflows add state, expiry, and edge cases to test |
| Satisfies regulatory segregation-of-duties requirements | Two colluding parties still defeat it |

The central tension is between assurance and throughput. Each extra key reduces the chance that one failure causes harm, and each extra key slows the people doing legitimate work. If the second key is cheap to give, people give it without thinking, and the pattern decays into theater. Spend the second key only where the downside is large, make the approver see exactly what they approve, and keep the volume low enough that each approval gets real attention.

## Implementation notes

- **Bind approvals to content.** Approve a digest of the exact payload, not a ticket number. Show the approver the decoded payload, not a summary the requester wrote.
- **Enforce on the server.** Hiding the "execute" button is not enforcement. The check belongs where the side effect happens, typically behind a [Policy Enforcement Point](../policy-enforcement-point/).
- **Check independence properly.** Reject self-approval, duplicate approvals, and service accounts that several people share. If your directory knows reporting lines, consider rejecting approvals from the requester's direct reports.
- **Expire approvals.** A pending action that waits weeks for approval should be resubmitted.
- **Use thresholds and roles.** [Role-Based Access Control](../role-based-access-control/) defines who can supply each key; a threshold decides when the second key is needed at all.
- **Split secrets cryptographically when people are the keys.** [Shamir's secret sharing](https://en.wikipedia.org/wiki/Shamir%27s_secret_sharing) lets any k of n custodians reconstruct a key while fewer learn nothing.
- **Watch for collusion signals.** Pairs who always approve each other, approvals seconds after requests, and approvals outside business hours are worth reviewing in the [Audit Trail](../audit-trail/).
- **Test the negative paths.** Self-approval, a changed payload, a revoked approver, an expired request, and concurrent execution should each have a test.

## Known uses

- Code hosting platforms such as GitHub offer protected branches that require approving reviews before merge, and the author of a pull request cannot approve it.
- HashiCorp Vault's default seal uses Shamir's secret sharing, so several key holders must provide unseal key shares before a sealed Vault can be unsealed.
- The DNSSEC root key signing ceremonies run by IANA require several trusted community representatives and staff to be present before the root key can be used.
- Banking systems have used dual control for wire transfers and vault access for decades, and bank safe-deposit boxes that need both the customer's key and the bank's key are the example Saltzer and Schroeder used.
- Nuclear command systems use the two-man rule, which the 1975 paper also cites.

## Related patterns

- [Principle of Least Privilege](../principle-of-least-privilege/): gives each party as little as possible; separation of privilege then requires several parties for the most dangerous actions.
- [Privilege Separation](../privilege-separation/): a different idea with a similar name, splitting a program into processes with different privileges.
- [Multi-Factor Authentication](../multi-factor-authentication/): several proofs from one person; often required of approvers, but not a substitute for a second person.
- [Defense in Depth](../defense-in-depth/): layers independent controls; separation of privilege is one layer for high-value actions.
- [Complete Mediation](../complete-mediation/): re-checking authority at execution time keeps approvals honest.
- [Audit Trail](../audit-trail/): records who held each key, which makes collusion detectable.
- [Role-Based Access Control](../role-based-access-control/): defines who may request and who may approve.
- [Policy Enforcement Point](../policy-enforcement-point/): where the multi-key check is enforced.

## References and further reading

- Jerome H. Saltzer and Michael D. Schroeder, "The Protection of Information in Computer Systems", *Proceedings of the IEEE*, vol. 63, no. 9, 1975. Section I.A.3 lists separation of privilege among the eight design principles. <https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- Wikipedia, "Saltzer and Schroeder's design principles". <https://en.wikipedia.org/wiki/Saltzer_and_Schroeder%27s_design_principles>
- Ross Anderson, *Security Engineering: A Guide to Building Dependable Distributed Systems*, 3rd edition, Wiley, 2020. Covers dual control in banking and the two-person rule. <https://www.cl.cam.ac.uk/~rja14/book.html>
- Matt Bishop, *Computer Security: Art and Science*, 2nd edition, Addison-Wesley, 2018.
- Richard E. Smith, "A Contemporary Look at Saltzer and Schroeder's 1975 Design Principles", *IEEE Security & Privacy*, vol. 10, no. 6, 2012.
- NIST, *Security and Privacy Controls for Information Systems and Organizations*, Special Publication 800-53 Revision 5, 2020, control AC-5, "Separation of Duties".
- Niels Provos, Markus Friedl, and Peter Honeyman, "Preventing Privilege Escalation", 12th USENIX Security Symposium, 2003. The origin of privilege separation, useful for contrast. <https://www.usenix.org/conference/12th-usenix-security-symposium/preventing-privilege-escalation>
- GitHub Docs, "About protected branches". <https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches>
- HashiCorp, "Seal/Unseal", Vault documentation. <https://developer.hashicorp.com/vault/docs/concepts/seal>
- Wikipedia, "Two-man rule". <https://en.wikipedia.org/wiki/Two-man_rule>
