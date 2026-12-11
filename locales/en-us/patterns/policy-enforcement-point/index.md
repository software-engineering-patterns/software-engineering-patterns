---
title: Policy Enforcement Point
slug: policy-enforcement-point
category: security
kind: pattern
summary: Put a single, unavoidable checkpoint in front of protected resources that asks a separate decision point whether each request is allowed and enforces the answer.
aliases:
  - PEP
  - PEP/PDP split
  - Externalized authorization
tags:
  - authorization
  - access-control
  - policy
  - architecture
related:
  - complete-mediation
  - attribute-based-access-control
  - role-based-access-control
  - policy-as-code
  - gatekeeper
  - api-gateway
  - sidecar
  - interceptor
---

# Policy Enforcement Point

## Summary

A policy enforcement point (PEP) is the component that intercepts every request to a protected resource, asks a policy decision point (PDP) whether the request is allowed, and then enforces the answer: it forwards the request, rejects it, or carries out conditions attached to the decision. Separating enforcement from decision lets you change authorization rules without changing every service, and lets one policy govern many enforcement sites. The terms come from IETF policy-based networking (RFC 2753) and the OASIS XACML standard.

## Also known as

PEP, the PEP/PDP split, externalized authorization. In zero trust literature the PEP is the gate in front of each resource; in service meshes it is often a [Sidecar](../sidecar/) proxy.

## Intent

Guarantee that every access to a resource is checked, by routing it through an enforcement point that cannot be bypassed, while keeping the logic of who may do what in a separate, centrally managed decision point.

## Problem

An insurance company has thirty services: claims, policies, payments, documents, customer profiles. Each one grew its own authorization code. The claims service checks `if (user.roles.includes("adjuster"))` in its controllers. The documents service checks ownership in a SQL `WHERE` clause. The payments service has an admin bypass added during an incident and never removed. The reporting service forgot to check anything on its export endpoint, which is how an intern downloaded every claim in the state.

Now a regulation arrives: adjusters may view claims only in states where they hold a license, and any access to medical attachments must be logged for review. The security team cannot answer "where do we check claim access?" because the answer is "in forty places, differently". Changing the rule means thirty pull requests, thirty deployments, and no confidence that the thirty-first path is covered.

The problems are mixed together. Deciding is scattered across code, and enforcing depends on every developer remembering to call the right check on every path. Broken access control has topped the OWASP Top 10 web application risks since 2021 for exactly this reason.

## Context and forces

- **Complete mediation.** Every access must be checked, every time (see [Complete Mediation](../complete-mediation/)). A single forgotten path is a breach.
- **Policy changes faster than code.** Regulations, contracts, and org charts move; services should not need redeploying to follow them.
- **Consistency.** The same request should get the same answer from every service.
- **Local knowledge.** Only the service knows which resource a request touches and what attributes it has.
- **Latency and availability.** A remote decision call on every request adds milliseconds and a new dependency that can fail.
- **Auditability.** Security teams need one place that records what was asked and what was decided.
- **Fail-safe behavior.** When the decision point is unreachable, the safe default is to deny, which can turn a policy service outage into a product outage.

## Solution

Split authorization into roles with narrow responsibilities, the architecture described by XACML and NIST SP 800-162:

- **Policy enforcement point (PEP)**: sits in the request path. It builds a decision request (subject, action, resource, context), sends it to the PDP, and enforces the result. It contains no policy logic.
- **Policy decision point (PDP)**: evaluates policies against the decision request and returns permit, deny, or "not applicable", optionally with **obligations** (things the PEP must do, such as log or redact) and **advice** (things it may do).
- **Policy information point (PIP)**: supplies attributes the request lacks, such as a user's licensed states or a claim's jurisdiction.
- **Policy administration point (PAP)**: where policies are written, reviewed, versioned, and distributed to PDPs.

The PEP's contract is strict. It must be on every path to the resource. It must treat anything other than an explicit permit (deny, not applicable, timeout, malformed response, unknown obligation) as deny. And it must carry out obligations before releasing the response, or refuse the request if it cannot.

PEPs can live at several layers, often more than one at a time: at the edge in an [API Gateway](../api-gateway/) or [Gatekeeper](../gatekeeper/), beside each service as a sidecar proxy, inside each service as middleware or an [Interceptor](../interceptor/), or at the data layer as row-level security. Coarse checks ("is this a valid employee token for the claims API?") belong at the edge; fine checks ("may this adjuster read claim 7781?") belong where the resource is known.

## Structure

```mermaid
sequenceDiagram
    participant C as Client
    participant PEP as Policy enforcement point
    participant PDP as Policy decision point
    participant PIP as Policy information point
    participant S as Protected service
    C->>PEP: GET /claims/7781/attachments/3
    PEP->>PEP: Authenticate, build decision request
    PEP->>PDP: subject, action, resource, context
    PDP->>PIP: Fetch licensed states, claim jurisdiction
    PIP-->>PDP: Attributes
    PDP-->>PEP: Permit, obligation: log-medical-access
    PEP->>PEP: Fulfill obligation (write audit record)
    PEP->>S: Forward request
    S-->>PEP: Attachment
    PEP-->>C: 200 OK
```

The client never reaches the service except through the PEP. The PEP knows how to describe the request and how to enforce a decision, but nothing about why a decision was made. The PDP knows the policies but never touches the resource. If the PDP had answered deny, or not answered within the timeout, the PEP would have returned `403` (or `503`) without contacting the service.

## Example

This TypeScript middleware is a PEP for an HTTP service. It describes each request, calls a PDP with a timeout, caches permits briefly, fails closed, and fulfills obligations before calling the handler. The PDP call follows the shape of Open Policy Agent's data API: the request is wrapped in `input` and the decision comes back in `result`.

```typescript
interface DecisionRequest {
  subject: { id: string; roles: readonly string[]; tenantId: string };
  action: string;
  resource: { type: string; id: string; attributes?: Record<string, unknown> };
  context: { ip: string; time: string };
}

interface DecisionResponse {
  decision: "permit" | "deny" | "not-applicable";
  obligations?: readonly string[];
  reason?: string;
}

interface HttpRequest {
  method: string;
  path: string;
  ip: string;
  principal?: { id: string; roles: readonly string[]; tenantId: string };
}

interface HttpResponse { status: number; body: unknown }
type Handler = (req: HttpRequest) => Promise<HttpResponse>;

type ObligationHandler = (req: DecisionRequest) => Promise<void>;

interface PepOptions {
  pdpUrl: string;
  timeoutMs: number;
  permitCacheTtlMs: number;
  describe: (req: HttpRequest) => { action: string; resource: DecisionRequest["resource"] };
  obligations: Record<string, ObligationHandler>;
  audit: (entry: { request: DecisionRequest; response: DecisionResponse | null; enforced: "allow" | "deny" }) => void;
}

export function policyEnforcementPoint(options: PepOptions, handler: Handler): Handler {
  const cache = new Map<string, { response: DecisionResponse; expires: number }>();

  async function decide(request: DecisionRequest): Promise<DecisionResponse | null> {
    const key = JSON.stringify([request.subject, request.action, request.resource]);
    const hit = cache.get(key);
    if (hit && hit.expires > Date.now()) return hit.response;

    try {
      const res = await fetch(options.pdpUrl, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ input: request }),
        signal: AbortSignal.timeout(options.timeoutMs),
      });
      if (!res.ok) return null;
      const body = (await res.json()) as { result?: DecisionResponse };
      const response = body.result;
      if (!response) return null; // undefined policy path or malformed answer
      // Cache only plain permits; denials and obligations are always re-evaluated.
      if (response.decision === "permit" && !response.obligations?.length) {
        cache.set(key, { response, expires: Date.now() + options.permitCacheTtlMs });
      }
      return response;
    } catch {
      return null; // timeout, network error, bad JSON
    }
  }

  return async (req) => {
    if (!req.principal) return { status: 401, body: { error: "unauthenticated" } };

    const { action, resource } = options.describe(req);
    const decisionRequest: DecisionRequest = {
      subject: req.principal,
      action,
      resource,
      context: { ip: req.ip, time: new Date().toISOString() },
    };

    const response = await decide(decisionRequest);
    if (response?.decision !== "permit") {
      options.audit({ request: decisionRequest, response, enforced: "deny" });
      return response === null
        ? { status: 503, body: { error: "authorization unavailable" } }
        : { status: 403, body: { error: "forbidden" } };
    }

    for (const name of response.obligations ?? []) {
      const fulfill = options.obligations[name];
      if (!fulfill) {
        options.audit({ request: decisionRequest, response, enforced: "deny" });
        return { status: 403, body: { error: `unsupported obligation ${name}` } };
      }
      await fulfill(decisionRequest); // if this throws, the request fails
    }

    options.audit({ request: decisionRequest, response, enforced: "allow" });
    return handler(req);
  };
}
```

Wiring it into the claims service. The `describe` function maps routes to actions and resources; it is the only service-specific part.

```typescript
declare function writeMedicalAccessLog(req: DecisionRequest): Promise<void>;
declare function getClaimAttachment(claimId: string, attachmentId: string): Promise<Uint8Array>;

const describeClaimsRequest = (req: HttpRequest) => {
  const match = /^\/claims\/([\w-]+)\/attachments\/([\w-]+)$/.exec(req.path);
  if (match) {
    return {
      action: req.method === "GET" ? "claim-attachment:read" : "claim-attachment:write",
      resource: { type: "claim-attachment", id: `${match[1]}/${match[2]}` },
    };
  }
  return { action: "unknown", resource: { type: "unknown", id: req.path } }; // PDP will not permit
};

const getAttachment: Handler = async (req) => {
  const [, , claimId, , attachmentId] = req.path.split("/");
  return { status: 200, body: await getClaimAttachment(claimId ?? "", attachmentId ?? "") };
};

export const protectedGetAttachment = policyEnforcementPoint(
  {
    pdpUrl: "http://localhost:8181/v1/data/claims/authz",
    timeoutMs: 150,
    permitCacheTtlMs: 5_000,
    describe: describeClaimsRequest,
    obligations: { "log-medical-access": writeMedicalAccessLog },
    audit: (entry) => console.info(JSON.stringify({ type: "authz", ...entry })),
  },
  getAttachment,
);

const result = await protectedGetAttachment({
  method: "GET",
  path: "/claims/7781/attachments/3",
  ip: "10.2.4.19",
  principal: { id: "adjuster-55", roles: ["adjuster"], tenantId: "northwind-insurance" },
});
```

The PDP URL points at a local sidecar so the decision call stays on the same host. The licensing rule and the medical logging obligation live in policy, not in this code. When the regulation changes again, the security team updates the policy bundle, and every service that enforces through this middleware picks it up.

## When to use

- Many services or endpoints must apply the same authorization rules, and you want one policy source with many enforcement sites.
- Policies change on a different schedule from application code, or are owned by a separate security or compliance team.
- You need a single audit record of every authorization decision.
- You adopt [Attribute-Based Access Control](../attribute-based-access-control/) or a central relationship service and need a disciplined way for services to consult it.
- A [Zero Trust Architecture](../zero-trust-architecture/) requires a gate in front of every resource rather than a trusted internal network.

## When to not use

- A single application with simple role checks. A local function such as `authz.demand(user, "refund:approve")` already is an in-process PEP and PDP; a separate decision service adds latency and failure modes for nothing.
- Decisions that need deep knowledge of domain state mid-transaction (for example, an invariant across several aggregates). Those are business rules, not access policy; keep them in the domain model.
- Hard real-time paths where even a local sidecar call is too slow and policies can be compiled into the service instead.
- As a replacement for authentication. The PEP needs an authenticated principal to describe; verifying identity is a separate step (see [Access Token](../access-token/)).

## Trade-offs

| Pros | Cons |
| --- | --- |
| One choke point makes missing checks visible and rare | Adds a network hop or sidecar to every request |
| Policies change without redeploying services | The decision point becomes a critical dependency; fail-closed turns its outage into yours |
| Consistent decisions and a central audit trail | Describing requests well (resource IDs, attributes) still needs per-service code |
| Clear separation of duties between developers and policy authors | Caching decisions trades freshness for speed and can delay revocation |
| Enforcement can be layered: edge, sidecar, in-process, data | Coarse edge PEPs give false confidence if fine-grained checks are missing |

The central tension is between centralization and availability. A central decision point gives consistency and governance, and also puts a remote call on every request's critical path, so a slow or unavailable PDP means a slow or unavailable product. Most mature deployments resolve this by distributing policy rather than decisions: the PAP publishes signed policy bundles, each service runs a local PDP (a sidecar or an embedded library), and decisions are made on the same host from the latest bundle. The PEP stays simple; the PDP stays close.

## Implementation notes

- **Make bypass impossible.** Put the PEP where all traffic must flow: a framework-level middleware applied by default, a network policy that admits traffic only through the sidecar, or database row-level security. Opt-out should require a visible, reviewed annotation.
- **Fail closed, and separate the status codes.** Return `403` for deny and `503` for "could not decide" so that monitoring can tell a policy problem from an outage (see [Fail-Safe Defaults](../fail-safe-defaults/)).
- **Treat unknown obligations as deny.** A PEP that silently ignores "redact the SSN" is worse than no PEP.
- **Cache carefully.** Cache permits for seconds at most, cache denials briefly if at all, and never cache decisions that carry obligations. Watch for [time-of-check to time-of-use](https://en.wikipedia.org/wiki/Time-of-check_to_time-of-use) gaps between the decision and the action.
- **Filter collections at the data layer.** For list endpoints, ask the PDP for a filter (partial evaluation) and apply it in the query, rather than checking each row after loading it.
- **Log decision inputs and outputs** with a correlation ID, and redact sensitive attributes. These logs are your [Audit Trail](../audit-trail/) for authorization.
- **Test policies separately from enforcement.** Unit-test policies with decision requests (see [Policy as Code](../policy-as-code/)), and integration-test each PEP to prove it denies when the PDP is down or returns garbage.

## Known uses

- Open Policy Agent is commonly deployed as a local PDP with PEPs in Envoy (through its external authorization filter), Kubernetes admission control (Gatekeeper), and application middleware.
- Envoy's `ext_authz` filter and Istio's authorization policies act as sidecar and gateway PEPs.
- XACML 3.0 products such as AuthzForce and WSO2 Identity Server implement the PEP, PDP, PIP, and PAP roles from the OASIS standard.
- Amazon Verified Permissions provides a managed Cedar PDP that applications call from their own PEPs.
- PostgreSQL row-level security enforces policies at the data layer, below every application path.

## Related patterns

- [Complete Mediation](../complete-mediation/): the principle the PEP exists to implement.
- [Attribute-Based Access Control](../attribute-based-access-control/) and [Role-Based Access Control](../role-based-access-control/): models the PDP evaluates; the PEP is indifferent to which one.
- [Policy as Code](../policy-as-code/): how the policies behind the PDP are written, tested, and shipped.
- [Gatekeeper](../gatekeeper/): a hardened host that validates requests before they reach trusted services; often hosts a coarse-grained PEP.
- [API Gateway](../api-gateway/): a common home for edge PEPs that check tokens and scopes.
- [Sidecar](../sidecar/): runs a PEP (and often a local PDP) beside each service instance.
- [Interceptor](../interceptor/): the in-process mechanism used to place a PEP around handlers.
- [Delegated Authorization](../delegated-authorization/): the PEP at a resource server validates tokens and scopes issued under delegation.

## References and further reading

- R. Yavatkar, D. Pendarakis, and R. Guerin, "A Framework for Policy-based Admission Control", RFC 2753, IETF, 2000. <https://www.rfc-editor.org/rfc/rfc2753>
- OASIS, "eXtensible Access Control Markup Language (XACML) Version 3.0", OASIS Standard, 2013. <https://docs.oasis-open.org/xacml/3.0/xacml-3.0-core-spec-os-en.html>
- Vincent C. Hu and others, "Guide to Attribute Based Access Control (ABAC) Definition and Considerations", NIST Special Publication 800-162, 2014, updated 2019. <https://csrc.nist.gov/pubs/sp/800/162/upd2/final>
- Scott Rose, Oliver Borchert, Stu Mitchell, and Sean Connelly, "Zero Trust Architecture", NIST Special Publication 800-207, 2020. <https://doi.org/10.6028/NIST.SP.800-207>
- Jerome H. Saltzer and Michael D. Schroeder, "The Protection of Information in Computer Systems", *Proceedings of the IEEE*, vol. 63, no. 9, 1975. <https://www.cs.virginia.edu/~evans/cs551/saltzer/>
- Open Policy Agent documentation. <https://www.openpolicyagent.org/docs/latest/>
- Envoy documentation, "External Authorization" HTTP filter. <https://www.envoyproxy.io/docs/envoy/latest/configuration/http/http_filters/ext_authz_filter>
- OWASP, "A01:2021 Broken Access Control", OWASP Top 10. <https://owasp.org/Top10/A01_2021-Broken_Access_Control/>
- Wikipedia, "XACML". <https://en.wikipedia.org/wiki/XACML>
