---
title: Principle of Least Privilege
slug: principle-of-least-privilege
category: security
kind: pattern
summary: Give every user, process, and component only the permissions it needs for its current job, and only for as long as it needs them.
aliases:
  - Least Privilege
  - Principle of Least Authority
  - Principle of Minimal Privilege
tags:
  - security
  - access-control
  - authorization
  - saltzer-schroeder
related:
  - defense-in-depth
  - separation-of-privilege
  - privilege-separation
  - capability-based-security
  - role-based-access-control
  - secrets-management
  - least-common-mechanism
  - sandbox
---

# Principle of Least Privilege

## Summary

The principle of least privilege says that every program and every user should operate with the smallest set of privileges needed to complete the job at hand. When something goes wrong, through a bug, a stolen credential, or a malicious insider, the damage is bounded by what that identity was allowed to do. Least privilege does not stop the first compromise; it shrinks what the compromise is worth.

## Also known as

Least Privilege, Principle of Least Authority (POLA, common in the capability-security community), Principle of Minimal Privilege.

## Intent

Limit the damage that any accident, error, or compromise can cause, and reduce the number of interactions between privileged components that you have to audit.

## Problem

An online store runs a nightly job that exports yesterday's invoices to the accounting system. When it was written, the quickest way to get it working was to reuse the main application's database credentials and the cloud account's administrator keys, which were already in the deployment environment. The job worked, and nobody looked at it again.

Two years later, a dependency of the export job is compromised in a supply-chain attack. The malicious code runs inside the job, with the job's credentials. It can read every customer's password hash, change product prices, delete backups, and create new cloud users to keep access. The export job needed to read one table and write one file to one bucket. It was trusted with the whole company.

This is the most common shape of a damaging breach: the first foothold is small, and excessive privilege turns it into a large one. Saltzer and Schroeder put it plainly in 1975: every program and every user should operate using the least set of privileges necessary to complete the job. The export job violated that principle in three ways: it had permissions on resources it never used (other tables), kinds of access it never needed (write, delete), and access for far longer than it ran (permanent keys for a five-minute job).

## Context and forces

- **Broad permissions are convenient.** Granting admin access makes the error go away today. Working out the exact permissions takes time and knowledge.
- **Requirements change.** A narrowly scoped job gains a feature, hits "access denied" in production, and someone widens the grant rather than adjusting it.
- **Permissions accumulate.** People change teams and keep old access. Services get new grants and never lose old ones.
- **Too narrow is also a failure.** A system that blocks legitimate work trains people to request blanket exceptions or share credentials.
- **Granularity costs.** Fine-grained roles and per-resource grants need tooling, reviews, and naming discipline to stay manageable.
- **Static grants outlive their purpose.** A permission needed once a month should not be live all month.

## Solution

Treat every privilege as a liability to be justified, and reduce privilege along three dimensions:

- **Scope**: which resources. A specific table, bucket prefix, queue, or tenant, not "all".
- **Rights**: which operations. Read without write, append without delete, invoke without configure.
- **Time**: how long. Short-lived credentials issued for a task and expiring with it, instead of long-lived keys.

Then apply the principle at every level where identities exist:

- **People**: role-based grants, just-in-time elevation for rare tasks, regular access reviews.
- **Services and jobs**: one identity per workload, each with its own narrow policy.
- **Processes**: drop operating system privileges after startup, run as a non-root user, restrict system calls with tools such as [seccomp](https://en.wikipedia.org/wiki/Seccomp).
- **Code**: pass objects that can do only what the callee needs. A function that formats invoices should receive an invoice reader, not the database connection.

The participants are:

- **Subject**: the user, service, process, or function that acts.
- **Privilege**: a right to perform an operation on a resource.
- **Grant authority**: the component that issues privileges, such as an identity provider, a token service, or a policy store.
- **Enforcement point**: the component that checks the privilege on each access (see [Complete Mediation](../complete-mediation/)).

## Structure

```mermaid
sequenceDiagram
    participant Job as Invoice export job
    participant STS as Token service
    participant DB as Database
    participant Bucket as Export bucket
    Job->>STS: request grant for task "export-invoices:2026-12-10"
    STS-->>Job: token: SELECT invoices, PUT exports/2026-12-10/*, expires in 15 min
    Job->>DB: SELECT from invoices (token)
    DB-->>Job: rows
    Job->>Bucket: PUT exports/2026-12-10/invoices.csv (token)
    Job->>DB: SELECT from customers (token)
    DB-->>Job: denied
```

The job holds no standing credentials. When it starts, it asks the token service for a grant tied to one task. The grant names one table, one storage prefix, and a short expiry. Each resource checks the grant on every call, so a compromised dependency that tries to read the `customers` table, or to keep using the token tomorrow, is refused.

## Example

The TypeScript below shows least privilege at two levels. First, a small grant service mints task-scoped, expiring grants, and resources enforce them. Second, the export logic itself receives narrow interfaces, so even code inside the process cannot reach what it does not need.

```typescript
type Action = "read" | "write" | "delete";

interface Permission { action: Action; resource: string } // resource may end with "*" as a prefix match

interface Grant {
  subject: string;
  task: string;
  permissions: readonly Permission[];
  expiresAt: number; // epoch ms
}

class PermissionDenied extends Error {
  constructor(subject: string, action: Action, resource: string) {
    super(`${subject} may not ${action} ${resource}`);
    this.name = "PermissionDenied";
  }
}

// Policy: the most any task of this kind may ever receive.
const TASK_POLICIES: Record<string, (date: string) => Permission[]> = {
  "export-invoices": (date) => [
    { action: "read", resource: "db:invoices" },
    { action: "write", resource: `bucket:exports/${date}/*` },
  ],
};

export class GrantService {
  constructor(private readonly now: () => number = Date.now) {}

  issue(subject: string, taskKind: string, date: string, ttlMs = 15 * 60_000): Grant {
    const policy = TASK_POLICIES[taskKind];
    if (!policy) throw new Error(`no policy for task kind ${taskKind}`); // unknown means nothing
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("invalid date");
    return { subject, task: `${taskKind}:${date}`, permissions: policy(date), expiresAt: this.now() + ttlMs };
  }
}

export function authorize(grant: Grant, action: Action, resource: string, now = Date.now()): void {
  const ok =
    now < grant.expiresAt &&
    grant.permissions.some(
      (p) =>
        p.action === action &&
        (p.resource.endsWith("*") ? resource.startsWith(p.resource.slice(0, -1)) : resource === p.resource),
    );
  if (!ok) throw new PermissionDenied(grant.subject, action, resource);
}
```

The resources check the grant on every call. The export code never sees the database or the bucket directly; it receives two narrow capabilities.

```typescript
interface Invoice { id: string; customerId: string; totalCents: number; issuedOn: string }

// Narrow capabilities: this is everything the export logic can do.
interface InvoiceReader { invoicesIssuedOn(date: string): Promise<Invoice[]> }
interface ExportWriter { put(fileName: string, body: string): Promise<void> }

interface SqlClient { query<R>(sql: string, params: unknown[]): Promise<R[]> }
interface ObjectStore { putObject(key: string, body: string): Promise<void> }

function invoiceReader(grant: Grant, sql: SqlClient): InvoiceReader {
  return {
    async invoicesIssuedOn(date) {
      authorize(grant, "read", "db:invoices");
      return sql.query<Invoice>(
        'SELECT id, customer_id AS "customerId", total_cents AS "totalCents", issued_on AS "issuedOn" FROM invoices WHERE issued_on = $1',
        [date],
      );
    },
  };
}

function exportWriter(grant: Grant, store: ObjectStore, date: string): ExportWriter {
  return {
    async put(fileName, body) {
      const key = `exports/${date}/${fileName}`;
      authorize(grant, "write", `bucket:${key}`);
      await store.putObject(key, body);
    },
  };
}

// The business logic depends only on the capabilities it was handed.
export async function exportInvoices(date: string, reader: InvoiceReader, writer: ExportWriter): Promise<number> {
  const invoices = await reader.invoicesIssuedOn(date);
  const csv = ["id,customer_id,total_cents,issued_on", ...invoices.map((i) => `${i.id},${i.customerId},${i.totalCents},${i.issuedOn}`)].join("\n");
  await writer.put("invoices.csv", csv);
  return invoices.length;
}

// Usage in the job's entry point.
declare const sql: SqlClient;
declare const store: ObjectStore;

const date = "2026-12-10";
const grant = new GrantService().issue("job:invoice-export", "export-invoices", date);
const count = await exportInvoices(date, invoiceReader(grant, sql), exportWriter(grant, store, date));
console.log(`exported ${count} invoices`);
```

In production, the grant would be a signed token from your identity provider or cloud token service, and the database and bucket would enforce it themselves, using a database role with `SELECT` on one table and a storage policy limited to one prefix. The in-process `authorize` calls then become a second, cheaper check, which is a small instance of [Defense in Depth](../defense-in-depth/). The narrow interfaces matter on their own: a reviewer can see from the signature of `exportInvoices` that it cannot touch customers or delete anything.

## When to use

- Always, as a default stance for production identities: services, jobs, CI pipelines, people, and devices.
- When you run third-party code: dependencies, plugins, build scripts, AI agents with tool access.
- When credentials might leak, which is every credential: put the smallest possible blast radius behind each.
- In multi-tenant systems, where one tenant's compromise must not reach others.
- When designing internal APIs, so that callers receive narrow capabilities rather than whole subsystems.

## When to not use

- Do not chase perfect granularity in a prototype or a throwaway environment with no real data. Set sensible boundaries (no production access) and move on.
- Do not split privileges so finely that operators cannot do incident response. Provide a controlled, audited break-glass path instead of removing the ability entirely.
- Do not treat it as a replacement for authentication or input validation. Least privilege limits damage; it does not prevent the first exploit.
- Do not confuse "least" with "fewest roles". One broad role is simpler and violates the principle; many tiny, unreviewed roles satisfy it on paper and nobody can audit them.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Limits the blast radius of bugs, leaks, and compromises | Takes effort to discover the exact permissions a workload needs |
| Makes privileged code small enough to audit | Too-narrow grants cause production failures and pressure to over-grant |
| Short-lived grants reduce the value of stolen credentials | Token issuance adds a dependency and a little latency |
| Narrow interfaces document what code can do | More roles, policies, and identities to manage and review |
| Supports compliance and access reviews | Break-glass and emergency access need careful design |

The central tension is between safety and friction. The tighter the grants, the less a compromise is worth, and the more often legitimate work hits a wall. Friction is not a small cost: every "access denied" that blocks a release teaches the team to ask for broader access next time. Resolve it with tooling rather than willpower. Generate policies from observed access (several cloud providers offer access analyzers), make requesting a narrow grant easier than requesting a broad one, use just-in-time elevation with automatic expiry, and review unused permissions on a schedule.

## Implementation notes

- **Start from zero.** New identities get nothing, then gain specific grants. This is [Fail-Safe Defaults](../fail-safe-defaults/) applied to permissions.
- **One identity per workload.** Shared service accounts make it impossible to scope privileges or attribute actions.
- **Prefer short-lived credentials.** Workload identity federation, signed tokens with expiry, and dynamic database credentials beat static keys stored in environment variables. See [Secrets Management](../secrets-management/).
- **Remove unused permissions.** Track last-used timestamps for grants and remove what has not been used in a review period.
- **Drop privileges early.** A process that needs root to bind a port should bind it and then switch to an unprivileged user, as OpenSSH's privilege separation does (see [Privilege Separation](../privilege-separation/)).
- **Watch for the confused deputy.** A privileged service acting on behalf of a less privileged caller must check the caller's authority, not its own. The [confused deputy problem](https://en.wikipedia.org/wiki/Confused_deputy_problem) is a least-privilege failure inside the deputy.
- **Distinguish it from neighbors.** [Separation of Privilege](../separation-of-privilege/) requires more than one condition (two keys) before granting access. [Least Common Mechanism](../least-common-mechanism/) minimizes shared mechanisms between users. [Capability-Based Security](../capability-based-security/) is one way to implement least privilege, by making authority something you hold and pass rather than something looked up.

## Known uses

- AWS IAM, Google Cloud IAM, and Azure role-based access control all name least privilege in their official best-practice guidance, and provide tools that report unused permissions.
- Kubernetes role-based access control (RBAC) lets you bind narrow roles to individual service accounts, and its good-practice guide recommends least privilege explicitly.
- OpenSSH and Postfix split themselves into processes with different privileges so that the network-facing parts run with very little authority.
- OpenBSD's `pledge` system call lets a program promise to use only a stated set of system call groups for the rest of its life.
- Deno runs scripts with no file, network, or environment access unless you grant each one with flags, and Node.js provides a similar opt-in permission model.

## Related patterns

- [Defense in Depth](../defense-in-depth/): least privilege makes each layer and component a small prize, so one breach does not unlock the next layer.
- [Separation of Privilege](../separation-of-privilege/): requires multiple independent conditions before granting access; complements narrow grants.
- [Privilege Separation](../privilege-separation/): splits a program into parts with different privilege levels, so most code runs with little authority.
- [Capability-Based Security](../capability-based-security/): a model where holding a reference is the permission, which makes least privilege natural in code.
- [Role-Based Access Control](../role-based-access-control/): a common way to manage least-privilege grants for people at scale.
- [Secrets Management](../secrets-management/): issues and rotates the short-lived credentials least privilege relies on.
- [Least Common Mechanism](../least-common-mechanism/): reduces shared mechanisms, a sibling Saltzer and Schroeder principle.
- [Sandbox](../sandbox/): enforces least privilege on code you do not trust.

## References and further reading

- Jerome H. Saltzer and Michael D. Schroeder, "The Protection of Information in Computer Systems", *Proceedings of the IEEE*, 63(9), 1975. <https://doi.org/10.1109/PROC.1975.9939>
- Norm Hardy, "The Confused Deputy (or why capabilities might have been invented)", *ACM SIGOPS Operating Systems Review*, 22(4), 1988.
- Niels Provos, Markus Friedl, and Peter Honeyman, "Preventing Privilege Escalation", 12th USENIX Security Symposium, 2003. <https://www.usenix.org/legacy/events/sec03/tech/full_papers/provos_et_al/provos_et_al.pdf>
- Heather Adkins, Betsy Beyer, Paul Blankinship, Piotr Lewandowski, Ana Oprea, and Adam Stubblefield, *Building Secure and Reliable Systems*, O'Reilly, 2020, chapter 5, "Design for Least Privilege". <https://google.github.io/building-secure-and-reliable-systems/>
- Amazon Web Services, "Security best practices in IAM", AWS Identity and Access Management User Guide. <https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html>
- Microsoft, "Best practices for Azure RBAC", Microsoft Learn. <https://learn.microsoft.com/en-us/azure/role-based-access-control/best-practices>
- Kubernetes, "Role Based Access Control Good Practices". <https://kubernetes.io/docs/concepts/security/rbac-good-practices/>
- MITRE, "CWE-250: Execution with Unnecessary Privileges". <https://cwe.mitre.org/data/definitions/250.html>
- Matt Bishop, *Computer Security: Art and Science*, 2nd edition, Addison-Wesley, 2018.
- Wikipedia, "Principle of least privilege". <https://en.wikipedia.org/wiki/Principle_of_least_privilege>
