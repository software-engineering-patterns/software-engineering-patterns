---
title: Complete Mediation
slug: complete-mediation
category: security
kind: pattern
summary: Check authority on every access to every object, rather than trusting an earlier check, a cached decision, or the path the request took.
aliases:
  - Reference Monitor
  - Always-Invoked Access Check
tags:
  - security
  - access-control
  - authorization
  - saltzer-schroeder
related:
  - policy-enforcement-point
  - fail-safe-defaults
  - principle-of-least-privilege
  - defense-in-depth
  - zero-trust-architecture
  - gatekeeper
  - interceptor
  - economy-of-mechanism
---

# Complete Mediation

## Summary

Complete mediation requires that every access to every protected object is checked for authority at the moment it happens. A check at login, at the edge of the network, or at the start of a long-lived session is not enough, because permissions change, objects change, and requests find side doors. The principle is simple to state and surprisingly hard to keep, because every cache, shortcut, and "already checked upstream" assumption quietly breaks it.

## Also known as

Reference Monitor, the name of the component that implements it, from James P. Anderson's 1972 report for the U.S. Air Force. The [reference monitor](https://en.wikipedia.org/wiki/Reference_monitor) concept requires that the check is always invoked, tamperproof, and small enough to verify. Some texts call it the always-invoked access check.

## Intent

Ensure that no path to a protected object bypasses the access check, and that each decision reflects the current authority of the requester and the current state of the object.

## Problem

A team builds a collaborative editor for contract drafts. Users open a document, and the browser keeps a WebSocket connection open for hours, streaming edits and comments. The server checks permission once, when the socket connects: "Is Dana an editor of draft 4812?" If yes, the connection is marked trusted and every message on it is applied.

Over time, three gaps appear. First, the account manager removes Dana from the deal after she moves to a competing firm. Her open browser tab keeps editing, because nothing checks again. Second, the socket protocol lets a client send `{ "documentId": 4977, "op": ... }`, and the server routes the edit to whatever document ID the message names, having checked only the document from the connection URL. That is an [insecure direct object reference](https://en.wikipedia.org/wiki/Insecure_direct_object_reference). Third, an export endpoint added later reads drafts straight from the database, because "the editor service already checks permissions".

Each of these is a failure of the same principle. Saltzer and Schroeder wrote in 1975 that every access to every object must be checked for authority, and they singled out the danger of remembering a previous check: when authority changes, the remembered result goes stale. Broken access control has been at or near the top of the OWASP Top 10 for years, and most of those bugs are not wrong checks but missing ones.

## Context and forces

- **Checks cost time.** Re-evaluating permissions on every message or row adds latency and load on the policy store.
- **Authority changes.** People leave, shares are revoked, documents are reclassified, and tokens are stolen. Decisions made earlier go stale.
- **Systems have many paths.** Web routes, background jobs, admin tools, exports, search indexes, and caches can all reach the same object.
- **Long-lived sessions are convenient.** WebSockets, streaming APIs, and long-lived tokens avoid repeated handshakes, and so stretch the time between checks.
- **Identifiers come from the client.** Any object ID in a request may name an object the caller should not see.
- **Upstream checks are tempting to trust.** "The gateway already authenticated this" is true, and is not the same as "the caller may touch this object".

## Solution

Put a single, always-invoked check in front of every protected object, and make it evaluate current authority for the specific object and operation on each access.

In practice:

- **Mediate at the object, not the entry point.** Authorize "may this subject perform this action on this object now?" in the code that touches the object, using the object ID from the request, not the one from an earlier step.
- **Make bypass hard.** Route all access through one data-access layer or [Policy Enforcement Point](../policy-enforcement-point/) that cannot be skipped, for example by giving only that layer the database credentials.
- **Re-check on long-lived channels.** Authorize each message, or bound the life of a decision with a short expiry and an explicit revocation signal.
- **Cache carefully, or not at all.** If you cache decisions for performance, bound them by time and invalidate them on permission changes. A cache is a deliberate, measured exception to complete mediation, never an accident.
- **Close the check-to-use gap.** Check authority as close as possible to the use, and prefer operations that check and act atomically, avoiding [time-of-check to time-of-use](https://en.wikipedia.org/wiki/Time-of-check_to_time-of-use) races.

The participants are:

- **Subject**: the user or workload making the request.
- **Object**: the protected resource, such as a document, record, file, or queue.
- **Reference monitor**: the always-invoked check that mediates every access.
- **Policy store**: the current source of truth for grants, with a way to signal revocations.
- **Decision cache** (optional): a bounded, invalidatable cache of recent decisions.

## Structure

```mermaid
sequenceDiagram
    participant C as Client
    participant S as Edit service
    participant M as Reference monitor
    participant P as Policy store
    participant D as Documents
    C->>S: edit(doc 4812, op)
    S->>M: may user edit doc 4812?
    M->>P: current grants (or fresh cache entry)
    P-->>M: editor
    M-->>S: allow
    S->>D: apply op to doc 4812
    Note over P,M: owner revokes access
    P-->>M: revocation event: user, doc 4812
    C->>S: edit(doc 4812, op)
    S->>M: may user edit doc 4812?
    M-->>S: deny
    S-->>C: 403, close channel
```

Every edit passes through the reference monitor, which consults current grants, either directly or through a short-lived cache that the policy store invalidates on revocation. The second edit after the revocation is denied even though it arrives on the same open connection.

## Example

The TypeScript below implements a reference monitor with a bounded decision cache, revocation by version number, and per-message checks for a long-lived editing session. The object ID comes from each message, never from the connection.

```typescript
type Action = "view" | "comment" | "edit";

interface PolicyStore {
  roleFor(userId: string, documentId: string): Promise<"viewer" | "commenter" | "editor" | null>;
  // Incremented whenever any grant on the document changes.
  aclVersion(documentId: string): Promise<number>;
}

const ALLOWED: Record<"viewer" | "commenter" | "editor", readonly Action[]> = {
  viewer: ["view"],
  commenter: ["view", "comment"],
  editor: ["view", "comment", "edit"],
};

interface CachedDecision { allowed: boolean; aclVersion: number; expiresAt: number }

export class ReferenceMonitor {
  private readonly cache = new Map<string, CachedDecision>();

  constructor(
    private readonly policy: PolicyStore,
    private readonly maxAgeMs = 5_000,
    private readonly now: () => number = Date.now,
  ) {}

  async check(userId: string, documentId: string, action: Action): Promise<boolean> {
    const key = `${userId}|${documentId}|${action}`;
    try {
      const version = await this.policy.aclVersion(documentId); // cheap lookup, always fresh
      const cached = this.cache.get(key);
      if (cached && cached.aclVersion === version && cached.expiresAt > this.now()) return cached.allowed;

      const role = await this.policy.roleFor(userId, documentId);
      const allowed = role !== null && ALLOWED[role].includes(action);
      this.cache.set(key, { allowed, aclVersion: version, expiresAt: this.now() + this.maxAgeMs });
      return allowed;
    } catch {
      return false; // undecidable means deny
    }
  }

  revokeAllFor(userId: string): void {
    for (const key of this.cache.keys()) if (key.startsWith(`${userId}|`)) this.cache.delete(key);
  }
}
```

The editing session checks each message against the document that the message names, and closes the channel when authority disappears.

```typescript
interface EditMessage { type: "edit" | "comment"; documentId: string; payload: unknown }
interface Channel { send(msg: unknown): void; close(code: number, reason: string): void }
interface Documents {
  applyEdit(documentId: string, userId: string, payload: unknown): Promise<void>;
  addComment(documentId: string, userId: string, payload: unknown): Promise<void>;
}

export class EditingSession {
  constructor(
    private readonly userId: string,
    private readonly channel: Channel,
    private readonly monitor: ReferenceMonitor,
    private readonly documents: Documents,
  ) {}

  async onMessage(raw: string): Promise<void> {
    let msg: EditMessage;
    try {
      msg = JSON.parse(raw) as EditMessage;
    } catch {
      this.channel.send({ error: "malformed message" });
      return;
    }
    if ((msg.type !== "edit" && msg.type !== "comment") || typeof msg.documentId !== "string") {
      this.channel.send({ error: "unsupported message" });
      return;
    }

    const action = msg.type === "edit" ? "edit" : "comment";
    // Mediate this access: this user, this document, this action, now.
    if (!(await this.monitor.check(this.userId, msg.documentId, action))) {
      this.channel.send({ error: "forbidden", documentId: msg.documentId });
      this.channel.close(4403, "access revoked or not granted");
      return;
    }

    if (action === "edit") await this.documents.applyEdit(msg.documentId, this.userId, msg.payload);
    else await this.documents.addComment(msg.documentId, this.userId, msg.payload);
  }
}
```

The export endpoint goes through the same monitor instead of reading the database directly:

```typescript
declare const monitor: ReferenceMonitor;
declare function renderPdf(documentId: string): Promise<Uint8Array>;

export async function exportDraft(userId: string, documentId: string): Promise<Uint8Array> {
  if (!(await monitor.check(userId, documentId, "view"))) throw new Error("forbidden");
  return renderPdf(documentId);
}
```

Three choices matter. The cache key includes the ACL version, which is read fresh on every call, so any change to a document's grants invalidates every cached decision for it immediately; the time bound then limits staleness from anything the version does not capture. The object ID comes from each message, which closes the insecure direct object reference. And exports share the same monitor, so adding a new path to drafts does not create a new place where checks can be forgotten. To make that last point enforceable, give only the document module the database credentials that can read drafts.

## When to use

- Any system where permissions can change while a session, token, or connection is still alive.
- APIs that accept object identifiers from clients, which is nearly all of them.
- Long-lived channels: WebSockets, gRPC streams, server-sent events, message queue consumers.
- Multi-tenant systems, where a single missed check exposes another customer's data.
- Systems with several entry points to the same data: web, mobile, batch, admin, exports, search.

## When to not use

- Do not apply per-access checks to data that is intentionally public, such as published product pages; mediate the publishing step instead.
- Do not re-check inside a tight loop over objects that a single, atomic query has already filtered by authority, for example a database query with a row-level security policy. Here the database is the mediator.
- Do not treat an edge gateway as complete mediation. An [API Gateway](../api-gateway/) or [Gatekeeper](../gatekeeper/) that only authenticates callers is useful, but it cannot decide object-level access for the services behind it.
- When the cost of a fresh check is unacceptable, do not silently skip it. Use a bounded, invalidatable cache and document the maximum staleness.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Revocations take effect promptly | More policy lookups, more latency, more load on the policy store |
| Closes insecure direct object references and side-door paths | Requires discipline across every path to the data |
| One mediator is easier to audit than scattered checks | The mediator becomes critical infrastructure for availability |
| Reduces reliance on upstream assumptions | Caches reintroduce staleness and need careful invalidation |
| Makes access decisions loggable in one place | Long-lived channels need extra machinery to react to revocation |

The central tension is between freshness and cost. A check that consults the policy store on every access is always right and sometimes too slow; a cached or remembered decision is fast and sometimes wrong. Resolve it by making the cheap part fresh and the expensive part cacheable, as the example does with a version number, by bounding staleness with a short time-to-live, and by pushing revocations to the mediators that matter. Decide, explicitly and per resource, how many seconds of stale authority you can live with.

## Implementation notes

- **Check the object, not just the route.** "May an editor call this endpoint?" is half a decision. "May this user edit this document?" is the whole one.
- **Centralize, then make bypass hard.** Put access in a repository or service that owns the credentials. Code review is not a reliable way to keep a hundred call sites honest.
- **Use the database as a mediator when you can.** Row-level security policies make the database check every query against the current tenant, which is complete mediation for that path.
- **Mind file-system and resource races.** Open the file and then check the open handle, rather than checking a path and then opening it.
- **Short tokens plus revocation.** Access tokens with a lifetime of minutes bound staleness, and token introspection or revocation lists cover the gap.
- **Distinguish the principle from its mechanisms.** A [Policy Enforcement Point](../policy-enforcement-point/), an [Interceptor](../interceptor/), or a [Gatekeeper](../gatekeeper/) is where you implement mediation. Complete mediation is the requirement that such a check covers every access.
- **Log decisions.** A single mediator is the ideal place to record who accessed what, which feeds an [Audit Trail](../audit-trail/).

## Known uses

- Operating system kernels mediate file access through permission checks on open, and many security modules (Linux Security Modules such as SELinux and AppArmor) hook every security-relevant operation.
- PostgreSQL row-level security applies policies to every query on a table, including those from code that forgot a `WHERE` clause.
- Google's BeyondCorp and the zero trust model described in NIST SP 800-207 evaluate access per request rather than trusting a network location.
- OAuth 2.0 deployments pair short-lived access tokens with token introspection to limit how long a revoked grant stays usable.

## Related patterns

- [Policy Enforcement Point](../policy-enforcement-point/): the component that performs the check; complete mediation says it must be on every path.
- [Fail-Safe Defaults](../fail-safe-defaults/): what the mediator does when it cannot decide.
- [Principle of Least Privilege](../principle-of-least-privilege/): keeps the grants the mediator evaluates small.
- [Zero Trust Architecture](../zero-trust-architecture/): applies complete mediation to network access, with no trusted interior.
- [Defense in Depth](../defense-in-depth/): adds independent mediators at several layers.
- [Gatekeeper](../gatekeeper/) and [Interceptor](../interceptor/): common mechanisms for placing the check in front of a service.
- [Economy of Mechanism](../economy-of-mechanism/): keeps the mediator small enough to verify, as the reference monitor concept requires.

## References and further reading

- Jerome H. Saltzer and Michael D. Schroeder, "The Protection of Information in Computer Systems", *Proceedings of the IEEE*, 63(9), 1975. <https://doi.org/10.1109/PROC.1975.9939>
- James P. Anderson, *Computer Security Technology Planning Study*, ESD-TR-73-51, U.S. Air Force Electronic Systems Division, 1972.
- Scott Rose, Oliver Borchert, Stu Mitchell, and Sean Connelly, *Zero Trust Architecture*, NIST Special Publication 800-207, National Institute of Standards and Technology, 2020. <https://doi.org/10.6028/NIST.SP.800-207>
- OWASP, "A01:2021 Broken Access Control", OWASP Top 10. <https://owasp.org/Top10/A01_2021-Broken_Access_Control/>
- OWASP, "Authorization Cheat Sheet", OWASP Cheat Sheet Series. <https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- MITRE, "CWE-638: Not Using Complete Mediation". <https://cwe.mitre.org/data/definitions/638.html>
- MITRE, "CWE-367: Time-of-check Time-of-use (TOCTOU) Race Condition". <https://cwe.mitre.org/data/definitions/367.html>
- Ross Anderson, *Security Engineering: A Guide to Building Dependable Distributed Systems*, 3rd edition, Wiley, 2020. <https://www.cl.cam.ac.uk/~rja14/book.html>
- Wikipedia, "Reference monitor". <https://en.wikipedia.org/wiki/Reference_monitor>
