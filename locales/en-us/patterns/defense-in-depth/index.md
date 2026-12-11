---
title: Defense in Depth
slug: defense-in-depth
category: security
kind: pattern
summary: Protect an asset with several independent layers of controls so that the failure of any one layer does not expose it.
aliases:
  - Layered Security
  - Layered Defense
tags:
  - security
  - architecture
  - risk-management
  - access-control
related:
  - principle-of-least-privilege
  - zero-trust-architecture
  - complete-mediation
  - input-validation
  - sandbox
  - audit-trail
  - bulkhead
  - economy-of-mechanism
---

# Defense in Depth

## Summary

Defense in depth places several independent security controls between an attacker and an asset, so that a single bug, misconfiguration, or stolen credential does not lead straight to a breach. Each layer assumes the ones in front of it may already have failed. The goal is to turn "one mistake and we're breached" into "several unrelated mistakes, at the same time, before anyone notices".

## Also known as

Layered Security, Layered Defense. Safety engineering describes the same idea with the [Swiss cheese model](https://en.wikipedia.org/wiki/Swiss_cheese_model): every slice has holes, and an accident happens only when the holes line up.

## Intent

Make the security of an asset independent of the correctness of any single control, and buy time to detect and respond when a control fails.

## Problem

Picture a document service for a law firm. Clients log in through a web front end, which calls an internal API, which reads files from object storage and metadata from a database. The team put all its security effort into one place: the API gateway checks a session token, and everything behind the gateway trusts every request it receives.

Then three ordinary things happen over a year. A developer adds a debug route that a misconfigured ingress rule exposes directly, skipping the gateway. A [server-side request forgery](https://en.wikipedia.org/wiki/Server-side_request_forgery) bug in a thumbnail renderer lets an attacker make the internal API call itself. And the API's database user, created years ago "temporarily", can read every client's rows.

None of these is exotic. What makes them catastrophic is that the gateway was the only control. Once something got past it, nothing else asked whether the caller should see this client's documents. The design had a [single point of failure](https://en.wikipedia.org/wiki/Single_point_of_failure), and security single points of failure fail silently: no alarm sounds when an attacker walks around the one wall you built.

## Context and forces

- **Every control has bugs.** Authentication libraries have vulnerabilities, firewall rules drift, and code reviews miss things. You cannot make any single layer perfect.
- **Attackers chain weaknesses.** Real breaches rarely exploit one flaw. They combine a small bug with a permissive role and a missing alert.
- **Layers cost money and latency.** Every check adds code to maintain, a little latency, and one more thing that can reject a legitimate user.
- **Correlated layers are fake depth.** Three checks that all call the same buggy function, or all trust the same header, fail together.
- **Detection matters as much as prevention.** A breach found in an hour is far cheaper than one found in a year.
- **People operate the system.** Layers that are painful to use get disabled, bypassed, or granted blanket exceptions.

## Solution

Identify the asset worth protecting, then arrange controls of different kinds at different points on every path to it, so that an attacker must defeat several of them, and so that defeating one is likely to be noticed.

The layers fall into three broad families:

- **Preventive controls** stop an action: network segmentation, authentication, authorization checks, [input validation](../input-validation/), database permissions, encryption at rest.
- **Detective controls** notice an action: an [audit trail](../audit-trail/), anomaly alerts, integrity monitoring.
- **Responsive controls** limit damage once something is detected: credential revocation, automatic isolation, backups, rate limits that slow bulk exfiltration.

The participants are:

- **Asset**: the data or capability being protected, such as client documents.
- **Layers**: independent controls on the path to the asset, each enforced by a different mechanism and ideally owned by a different component.
- **Trust boundaries**: points where data or requests cross from less trusted to more trusted code. Each boundary is a natural place for a layer.
- **Monitoring**: the detective layer that turns a failed control into an incident someone can act on.

The single most important rule is independence. Two layers add real depth only when the failure that breaks one is unlikely to break the other. A gateway token check and a database row-level policy are independent: one is HTTP middleware, the other is enforced by the database engine. Two middleware functions that both read `req.user` are not.

## Structure

```mermaid
flowchart LR
    Client --> Edge["Edge: TLS, WAF, rate limit"]
    Edge --> Gateway["Gateway: authenticate token"]
    Gateway --> Service["Service: validate input, authorize per object"]
    Service --> DB[("Database: row-level security, least-privilege role")]
    Service --> Store[("Object store: scoped, short-lived URLs")]
    Service -.-> Audit["Audit log and alerts"]
    DB -.-> Audit
```

A request crosses several trust boundaries on its way to the data. The edge filters malformed and abusive traffic. The gateway establishes who the caller is. The service checks that this caller may act on this specific object, using validated input. The database enforces its own policy keyed to the tenant, so even a service bug that forgets a `WHERE` clause returns nothing it shouldn't. Every layer writes to the audit log, so a request that slips past one layer and is stopped by the next leaves a trace.

## Example

This TypeScript service returns a document to a client user. It keeps each layer separate and deliberately redundant: the service authorizes the request, and the database independently enforces tenant isolation through PostgreSQL row-level security.

```typescript
import { createHash, timingSafeEqual } from "node:crypto";

interface Principal { userId: string; tenantId: string; roles: readonly string[] }
interface DocumentRow { id: string; tenantId: string; ownerId: string; title: string; storageKey: string }

class AccessDenied extends Error {
  constructor(public readonly layer: string, reason: string) {
    super(`${layer}: ${reason}`);
    this.name = "AccessDenied";
  }
}

interface Db {
  // Runs fn in a transaction with a session variable that RLS policies read.
  withTenant<T>(tenantId: string, fn: (q: Query) => Promise<T>): Promise<T>;
}
type Query = <R>(sql: string, params: unknown[]) => Promise<R[]>;

interface Audit { record(event: Record<string, unknown>): void }
interface SignedUrls { forObject(key: string, ttlSeconds: number): Promise<string> }
interface TokenVerifier { verify(token: string): Promise<Principal | null> }

const DOCUMENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export class DocumentService {
  constructor(
    private readonly tokens: TokenVerifier,
    private readonly db: Db,
    private readonly urls: SignedUrls,
    private readonly audit: Audit,
  ) {}

  async download(bearer: string | undefined, documentId: string): Promise<string> {
    // Layer 1: authentication. Never trust identity headers set upstream.
    const principal = bearer ? await this.tokens.verify(bearer) : null;
    if (!principal) throw this.deny("authn", "missing or invalid token", { documentId });

    // Layer 2: input validation before the value reaches SQL or storage.
    if (!DOCUMENT_ID.test(documentId)) {
      throw this.deny("validation", "malformed document id", { documentId, userId: principal.userId });
    }

    // Layer 3: database-enforced tenant isolation (RLS) plus a parameterized query.
    const doc = await this.db.withTenant(principal.tenantId, async (query) => {
      const rows = await query<DocumentRow>(
        "SELECT id, tenant_id AS \"tenantId\", owner_id AS \"ownerId\", title, storage_key AS \"storageKey\" FROM documents WHERE id = $1",
        [documentId],
      );
      return rows[0];
    });
    if (!doc) throw this.deny("lookup", "not found or not visible", { documentId, userId: principal.userId });

    // Layer 4: application authorization, checked even though RLS already filtered.
    const sameTenant = constantTimeEqual(doc.tenantId, principal.tenantId);
    const allowed = sameTenant && (doc.ownerId === principal.userId || principal.roles.includes("case-admin"));
    if (!allowed) {
      // Reaching here means a lower layer let something through: alert, not just log.
      throw this.deny("authz", "object-level check failed", { documentId, userId: principal.userId, alert: true });
    }

    // Layer 5: hand out a short-lived, single-object URL instead of broad storage credentials.
    const url = await this.urls.forObject(doc.storageKey, 60);
    this.audit.record({ event: "document.download", documentId, userId: principal.userId, tenantId: principal.tenantId });
    return url;
  }

  private deny(layer: string, reason: string, context: Record<string, unknown>): AccessDenied {
    this.audit.record({ event: "access.denied", layer, reason, ...context });
    return new AccessDenied(layer, reason);
  }
}

function constantTimeEqual(a: string, b: string): boolean {
  const ha = createHash("sha256").update(a).digest();
  const hb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ha, hb);
}
```

The database layer lives in SQL, owned by a migration rather than by the service code:

```typescript
export const enableDocumentRls = `
  ALTER TABLE documents ENABLE ROW LEVEL SECURITY;
  ALTER TABLE documents FORCE ROW LEVEL SECURITY;
  CREATE POLICY tenant_isolation ON documents
    USING (tenant_id = current_setting('app.tenant_id')::uuid);
  -- The service role can read documents but cannot change policies or see other tables.
  GRANT SELECT ON documents TO document_reader;
`;
```

A test then proves that the layers are independent, by deliberately breaking one and checking that another still holds:

```typescript
import { test } from "node:test";
import assert from "node:assert/strict";

test("a cross-tenant document is refused even if RLS is misconfigured", async () => {
  const leakyDb: Db = {
    // Simulates a broken RLS policy that returns another tenant's row.
    withTenant: async (_tenant, fn) =>
      fn(async () => [{ id: "6f1c2a8e-0000-4000-8000-000000000001", tenantId: "other-firm", ownerId: "u-9", title: "Merger memo", storageKey: "k" }] as never[]),
  };
  const events: Record<string, unknown>[] = [];
  const service = new DocumentService(
    { verify: async () => ({ userId: "u-1", tenantId: "smith-legal", roles: [] }) },
    leakyDb,
    { forObject: async () => "https://storage.example.com/signed" },
    { record: (e) => events.push(e) },
  );

  await assert.rejects(service.download("token", "6f1c2a8e-0000-4000-8000-000000000001"), /authz/);
  assert.ok(events.some((e) => e.layer === "authz" && e.alert === true));
});
```

Notice that the application check in layer 4 should never fire in a healthy system, because row-level security already filtered the rows. That redundancy is the point. When it does fire, it tells you that a lower layer is broken, so the denial is raised as an alert.

## When to use

- The asset is valuable enough that one bug should not be enough to expose it: personal data, money movement, credentials, health records.
- The system is large or long-lived, so configuration drift and new code paths around your main control are likely.
- Several teams own different parts of the path to the data, and you cannot verify every change each of them makes.
- You must meet a compliance framework (NIST SP 800-53, ISO/IEC 27001, PCI DSS) that expects layered and detective controls.
- You run untrusted code or content, such as plugins, uploaded files, or user-supplied templates.

## When to not use

- As an excuse to skip fixing a known weak layer. A broken lock behind a good lock is still a broken lock, and attackers find the path you assumed nobody would take.
- When the extra layers are copies of the same check with the same blind spots. That adds cost without adding depth.
- For low-value, internal tooling where a breach costs less than the friction of several controls. Keep a sensible baseline and stop.
- When layers would make the system so complex that nobody understands the overall policy. Prefer fewer, independent, well-understood controls, following [Economy of Mechanism](../economy-of-mechanism/).
- As a substitute for knowing your threats. Layering without a threat model scatters effort; see [Threat Modeling](../threat-modeling/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| No single bug or misconfiguration exposes the asset | More controls to build, configure, and keep consistent |
| Slows attackers and creates chances to detect them | Each layer adds latency and another way to reject legitimate users |
| Redundant checks reveal when a lower layer is broken | Easy to create correlated "layers" that fail together |
| Fits how regulators and auditors assess risk | Can breed complacency ("another layer will catch it") |
| Limits blast radius when a component is compromised | Debugging a denial means checking several places |

The central tension is between independence and simplicity. Layers only help when they fail for different reasons, which pushes you toward different mechanisms owned by different components. But every new mechanism is more for you to understand, and an access policy split across a gateway, a service, a database, and a storage bucket is harder to reason about than one in a single place. Resolve it by choosing a small number of layers at real trust boundaries, making each one simple, and testing them independently, as the example's "leaky database" test does.

## Implementation notes

- **Draw the paths, not only the front door.** List every route to the asset: admin consoles, batch jobs, backups, analytics exports, support tools. Defense in depth fails most often on the path nobody drew.
- **Vary the mechanism.** Pair application checks with database policies, network segmentation with mutual authentication, and code review with runtime monitoring.
- **Treat a lower-layer catch as an incident.** If the application check denies something that row-level security should already have hidden, something is broken. Alert on it.
- **Fail closed at every layer.** A layer that errors should deny, as described in [Fail-Safe Defaults](../fail-safe-defaults/), or an attacker can disable it by making it throw.
- **Combine with least privilege.** Each component should hold only the credentials its layer needs, as in [Principle of Least Privilege](../principle-of-least-privilege/), so a compromised component cannot remove the layers behind it.
- **Do not confuse it with zero trust.** [Zero Trust Architecture](../zero-trust-architecture/) is a specific application of layered thinking to networks: it removes the idea of a trusted internal network and authenticates every request. Defense in depth is the broader principle and also covers detective and responsive controls.
- **Test by removing layers.** In tests or game days, disable one control and check that another catches the attack.

## Known uses

- PostgreSQL row-level security is commonly paired with application-level authorization so that tenant isolation survives a missing filter in application code.
- Web browsers combine site isolation, process sandboxes, [Content Security Policy](https://en.wikipedia.org/wiki/Content_Security_Policy), and same-origin checks, so that a single renderer bug does not compromise the user's other sites.
- Cloud providers recommend combining identity policies, network controls, encryption with separately managed keys, and logging, for example in the AWS Identity and Access Management (IAM) security best practices.
- NIST SP 800-160, the U.S. guidance on systems security engineering, names defense in depth as a design principle for trustworthy systems.

## Related patterns

- [Principle of Least Privilege](../principle-of-least-privilege/): limits what each layer and component can do, so one compromise does not unlock the rest.
- [Zero Trust Architecture](../zero-trust-architecture/): defense in depth applied to network trust, with authentication at every hop.
- [Complete Mediation](../complete-mediation/): makes each layer check every access, rather than only the first.
- [Input Validation](../input-validation/): a typical preventive layer at each trust boundary.
- [Sandbox](../sandbox/): a containment layer that limits damage when code is compromised.
- [Audit Trail](../audit-trail/): the detective layer that tells you a control has failed.
- [Bulkhead](../bulkhead/): the resilience analog, isolating failures rather than attacks.
- [Economy of Mechanism](../economy-of-mechanism/): the counterweight that keeps each layer small enough to get right.

## References and further reading

- Joint Task Force, *Security and Privacy Controls for Information Systems and Organizations*, NIST Special Publication 800-53, Revision 5, National Institute of Standards and Technology, 2020. <https://doi.org/10.6028/NIST.SP.800-53r5>
- Ron Ross, Mark Winstead, and Michael McEvilley, *Engineering Trustworthy Secure Systems*, NIST Special Publication 800-160 Volume 1, Revision 1, National Institute of Standards and Technology, 2022. <https://doi.org/10.6028/NIST.SP.800-160v1r1>
- Jerome H. Saltzer and Michael D. Schroeder, "The Protection of Information in Computer Systems", *Proceedings of the IEEE*, 63(9), 1975. <https://doi.org/10.1109/PROC.1975.9939>
- Ross Anderson, *Security Engineering: A Guide to Building Dependable Distributed Systems*, 3rd edition, Wiley, 2020. <https://www.cl.cam.ac.uk/~rja14/book.html>
- Heather Adkins, Betsy Beyer, Paul Blankinship, Piotr Lewandowski, Ana Oprea, and Adam Stubblefield, *Building Secure and Reliable Systems*, O'Reilly, 2020. <https://google.github.io/building-secure-and-reliable-systems/>
- OWASP, "A01:2021 Broken Access Control", OWASP Top 10. <https://owasp.org/Top10/A01_2021-Broken_Access_Control/>
- PostgreSQL Global Development Group, "Row Security Policies", PostgreSQL documentation. <https://www.postgresql.org/docs/current/ddl-rowsecurity.html>
- Amazon Web Services, "Security best practices in IAM", AWS Identity and Access Management User Guide. <https://docs.aws.amazon.com/IAM/latest/UserGuide/best-practices.html>
- Wikipedia, "Defense in depth (computing)". <https://en.wikipedia.org/wiki/Defense_in_depth_(computing)>
