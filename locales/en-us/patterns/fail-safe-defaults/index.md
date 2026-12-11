---
title: Fail-Safe Defaults
slug: fail-safe-defaults
category: security
kind: pattern
summary: Base access decisions on explicit permission rather than exclusion, so that anything not granted, and any error, results in denial.
aliases:
  - Default Deny
  - Fail Closed
  - Fail Secure
tags:
  - security
  - access-control
  - authorization
  - saltzer-schroeder
related:
  - secure-by-default
  - principle-of-least-privilege
  - complete-mediation
  - fail-fast
  - graceful-degradation
  - fallback
  - policy-enforcement-point
  - input-validation
---

# Fail-Safe Defaults

## Summary

Fail-safe defaults means that the default answer to "may this happen?" is no. Access is granted only when an explicit rule allows it; anything unlisted, unknown, or undecidable is denied. When the access check itself breaks, it breaks toward denial, so a crash, timeout, or missing configuration locks the door instead of opening it.

## Also known as

Default Deny, Fail Closed, Fail Secure. The term "allowlist" (formerly "whitelist") describes the same stance applied to lists of permitted values.

## Intent

Make mistakes in an access policy show up as visible, fixable denials of legitimate requests, rather than as silent grants to illegitimate ones.

## Problem

A clinic's patient portal has an authorization function. It was written when the portal had three kinds of users, and it looks like this: if the user is suspended, deny; if the user is a receptionist trying to view clinical notes, deny; otherwise allow. It works, every test passes, and nobody thinks about it again.

Then the product grows. A new "billing contractor" role is added for an outside firm. A new `/lab-results` route is added. A partner integration introduces API clients that have no role at all. Not one of these was in anybody's mind when the exclusion list was written, and so every one of them is allowed by default. The contractor can read lab results. API clients with no role at all can read everything.

A second bug hides in the same code. The portal calls an external policy service to check consent flags. When that service times out, the code catches the error, logs it, and continues, which means it continues to "allow". An attacker who can slow the policy service down, or who simply waits for an outage, gets unrestricted access.

Both bugs come from the same design choice: the system's starting position was "yes", and its rules carved out exceptions. Saltzer and Schroeder identified this in 1975 and argued that access decisions should be based on permission rather than exclusion. Their reasoning was practical: a design mistake in a permission-based system tends to refuse legitimate access, which someone quickly reports; a mistake in an exclusion-based system tends to allow illegitimate access, which nobody reports at all.

## Context and forces

- **Systems change faster than policies.** New roles, routes, fields, and client types appear constantly. An exclusion list cannot anticipate them.
- **Errors are normal.** Policy services time out, configuration files fail to load, and tokens arrive malformed. Each error path makes a decision, whether you write one or not.
- **Denials are visible; grants are not.** A wrongly denied user complains within minutes. A wrongly granted attacker stays quiet.
- **Availability matters too.** Denying everything during an outage can be its own disaster, for example a hospital unable to read allergy records.
- **Developers optimize for the happy path.** `catch (e) { log(e) }` feels harmless and quietly turns a check into a no-op.

## Solution

Structure every access decision so that "allow" is reachable only through an explicit, positive match, and every other path, including errors, ends in "deny".

Concretely:

- **Enumerate what is permitted.** Route tables, role grants, accepted file types, permitted algorithms, and allowed origins are lists of what is allowed. Anything not listed is refused.
- **Make the absence of data mean "no".** A missing role, an empty permission set, an unset configuration flag, or an unrecognized enum value all deny.
- **Fail closed on errors.** If the decision cannot be made (timeout, exception, unparsable token), the answer is deny.
- **Decide fail-open explicitly, never by accident.** Where availability must win, write that choice down as a named, reviewed exception with compensating controls, such as an [audit trail](../audit-trail/) and an alert.

The participants are:

- **Policy**: the set of explicit grants. Its empty state denies everything.
- **Decision function**: evaluates a request against the policy and returns allow only on a positive match.
- **Enforcement point**: calls the decision function and treats every outcome other than an explicit allow as deny (see [Policy Enforcement Point](../policy-enforcement-point/)).
- **Error handler**: converts failures in the decision path into denials, with logging.

## Structure

```mermaid
flowchart TD
    Request --> Known{"Route and action known?"}
    Known -- no --> Deny
    Known -- yes --> Decide["Evaluate explicit grants"]
    Decide -- error or timeout --> Deny
    Decide -- no matching grant --> Deny
    Decide -- explicit grant --> Allow
    Deny --> Log["Log decision"]
    Allow --> Log
```

There is exactly one arrow into Allow, and it requires a positive match. Every other edge, including the ones you did not plan for, leads to Deny. That shape is the whole pattern: the code that grants access is small and explicit, and everything else is denial by construction.

## Example

The TypeScript below shows the clinic's authorization rewritten with fail-safe defaults. It uses an explicit grant table, treats unknown routes and roles as denied, and fails closed when the external consent service misbehaves.

```typescript
type Role = "patient" | "nurse" | "physician" | "receptionist" | "billing-contractor";
type Action = "read" | "write";
type ResourceKind = "appointments" | "clinical-notes" | "lab-results" | "invoices";

interface Subject { id: string; roles: readonly string[] } // raw strings: tokens may carry roles we do not know
interface Request { subject: Subject; action: Action; resource: ResourceKind; patientId: string }

type Decision = { allow: true } | { allow: false; reason: string };

const DENY = (reason: string): Decision => ({ allow: false, reason });

// Explicit grants. A role or resource that is not listed has no access.
const GRANTS: Readonly<Record<Role, Partial<Record<ResourceKind, readonly Action[]>>>> = {
  patient: { appointments: ["read", "write"], "lab-results": ["read"], invoices: ["read"] },
  nurse: { appointments: ["read", "write"], "clinical-notes": ["read"], "lab-results": ["read"] },
  physician: { appointments: ["read"], "clinical-notes": ["read", "write"], "lab-results": ["read", "write"] },
  receptionist: { appointments: ["read", "write"] },
  "billing-contractor": { invoices: ["read"] },
};

const KNOWN_ROLES = new Set<string>(Object.keys(GRANTS));

function roleGrants(subject: Subject, resource: ResourceKind, action: Action): boolean {
  return subject.roles
    .filter((r): r is Role => KNOWN_ROLES.has(r)) // unknown roles grant nothing
    .some((r) => GRANTS[r][resource]?.includes(action) ?? false);
}

interface ConsentService {
  hasConsent(patientId: string, subjectId: string, signal: AbortSignal): Promise<boolean>;
}

export class ClinicAuthorizer {
  constructor(private readonly consent: ConsentService, private readonly timeoutMs = 300) {}

  async decide(req: Request): Promise<Decision> {
    if (!roleGrants(req.subject, req.resource, req.action)) return DENY("no matching grant");

    // Patients may only see their own records.
    if (req.subject.roles.includes("patient") && req.subject.roles.length === 1) {
      return req.subject.id === req.patientId ? { allow: true } : DENY("not the patient's own record");
    }

    // Staff need recorded consent. Any failure to confirm consent is a denial.
    try {
      const ok = await this.consent.hasConsent(req.patientId, req.subject.id, AbortSignal.timeout(this.timeoutMs));
      return ok === true ? { allow: true } : DENY("no consent on record");
    } catch (error) {
      console.error("consent check failed; denying", { patientId: req.patientId, error });
      return DENY("consent service unavailable");
    }
  }
}
```

The enforcement point at the HTTP layer applies the same rule: only a route listed in the table is reachable, and only an explicit `allow: true` lets the request through.

```typescript
interface HttpRequest { method: string; path: string; subject?: Subject }
interface HttpResponse { status: number; body: unknown }

const ROUTES: ReadonlyArray<{ method: string; pattern: RegExp; resource: ResourceKind; action: Action }> = [
  { method: "GET", pattern: /^\/patients\/([\w-]+)\/appointments$/, resource: "appointments", action: "read" },
  { method: "GET", pattern: /^\/patients\/([\w-]+)\/lab-results$/, resource: "lab-results", action: "read" },
  { method: "POST", pattern: /^\/patients\/([\w-]+)\/notes$/, resource: "clinical-notes", action: "write" },
  { method: "GET", pattern: /^\/patients\/([\w-]+)\/invoices$/, resource: "invoices", action: "read" },
];

export async function guard(
  req: HttpRequest,
  authorizer: ClinicAuthorizer,
  handler: (req: HttpRequest) => Promise<HttpResponse>,
): Promise<HttpResponse> {
  const route = ROUTES.find((r) => r.method === req.method && r.pattern.test(req.path));
  if (!route) return { status: 404, body: { error: "not found" } }; // unlisted routes do not exist
  if (!req.subject) return { status: 401, body: { error: "authentication required" } };

  const patientId = route.pattern.exec(req.path)![1];
  const decision = await authorizer.decide({ subject: req.subject, action: route.action, resource: route.resource, patientId });

  if (decision.allow !== true) return { status: 403, body: { error: "forbidden" } };
  return handler(req);
}
```

A few small choices carry the pattern. Roles arrive as plain strings and are filtered against `KNOWN_ROLES`, so a token with a role invented next year grants nothing. The comparison is `ok === true` rather than truthiness, so an odd response such as `"false"` or `{}` from the consent service does not count as consent. The `catch` block returns a denial instead of falling through. And the router treats unlisted routes as nonexistent, so a forgotten debug endpoint is unreachable until someone adds it to the table on purpose.

## When to use

- Every authorization decision: routes, records, fields, admin actions, internal APIs.
- Input acceptance at trust boundaries: allowed file types, content types, character sets, redirect targets, and cross-origin resource sharing (CORS) origins.
- Cryptographic negotiation: accept only listed algorithms and protocol versions. RFC 8725 recommends that JSON Web Token (JWT) libraries check the algorithm against an allowlist, partly because of attacks using the `none` algorithm.
- Network policy: firewalls and Kubernetes network policies that deny traffic unless a rule allows it.
- Configuration of security features: a missing setting should leave the protective behavior on.

## When to not use

- When a fail-closed decision endangers safety more than a fail-open one. A fire door that locks when power fails can kill people; emergency medical access may need a "break glass" path. Make that path explicit, audited, and narrow rather than making the whole system fail open.
- For non-security features where a sensible fallback serves users better, such as recommendations or personalization. There, [Graceful Degradation](../graceful-degradation/) and [Fallback](../fallback/) are the right tools.
- As a reason to block everything during design and grant broadly later "to make it work". A default-deny system with a wildcard grant is an exclusion system in disguise.

## Trade-offs

| Pros | Cons |
| --- | --- |
| New roles, routes, and clients get no access until someone grants it | Every legitimate new use needs an explicit grant |
| Policy mistakes show up as complaints, not breaches | Outages in the decision path become access outages |
| Attackers cannot gain access by causing errors or timeouts | Fail-closed checks can amplify a dependency failure |
| The allow path is small and easy to review | Allowlists need maintenance as legitimate use evolves |
| Supports audits: every grant is written down | Teams under pressure may add broad wildcard grants |

The central tension is between security and availability. Failing closed protects data and costs uptime when the decision path is sick. Treat the decision path as critical infrastructure: run the policy engine close to the caller, cache recent positive decisions for a short, bounded time, and protect it with timeouts and a [Circuit Breaker](../circuit-breaker/) that also fails closed. Where availability truly must win, write the fail-open exception down, limit it to the narrowest set of actions, and alert whenever it is used.

## Implementation notes

- **Distinguish it from Secure by Default.** Fail-safe defaults is a property of decision logic: no match and errors mean deny. [Secure by Default](../secure-by-default/) is a property of a shipped product: its out-of-the-box configuration is the safe one. They reinforce each other, and a product can have one without the other.
- **Distinguish it from Fail Fast.** [Fail Fast](../fail-fast/) is about surfacing errors early instead of continuing in a bad state. Fail-safe defaults is about which way a security decision goes when something is unknown or broken. Failing fast at startup when the policy file is missing is a good way to achieve failing closed.
- **Beware of truthiness.** In TypeScript and JavaScript, `if (result.denied)` allows when `denied` is missing. Test for the explicit allow value instead.
- **Watch the catch blocks.** Search your codebase for error handlers around authorization calls and check what each returns.
- **Use types to help.** A `Decision` union with an explicit `allow: true` branch makes it awkward to return "allow" by accident.
- **Test the unknowns.** Include tests for unknown roles, unknown routes, malformed tokens, and a decision service that throws or hangs.
- **Pair it with least privilege.** Default deny gives you an empty starting point; [Principle of Least Privilege](../principle-of-least-privilege/) keeps the grants you add on top of it small.

## Known uses

- Firewalls conventionally end their rule lists with a "deny all" rule, and cloud security groups deny inbound traffic unless a rule allows it.
- Kubernetes network policies switch a pod to default deny for a direction of traffic once any policy selects it.
- Browser same-origin policy and CORS deny cross-origin reads unless the server explicitly permits the origin.
- AWS IAM evaluates requests as implicitly denied unless a policy explicitly allows them, and an explicit deny overrides any allow.
- Content Security Policy lets sites declare the script sources they allow, blocking everything else.

## Related patterns

- [Secure by Default](../secure-by-default/): the product-configuration counterpart; ship with protective settings on.
- [Principle of Least Privilege](../principle-of-least-privilege/): keeps the explicit grants on top of default deny as small as possible.
- [Complete Mediation](../complete-mediation/): ensures the default-deny check runs on every access, not only the first.
- [Policy Enforcement Point](../policy-enforcement-point/): the component that must treat anything other than an explicit allow as deny.
- [Input Validation](../input-validation/): applies the same allowlist stance to data.
- [Fail Fast](../fail-fast/): a related but distinct principle about surfacing errors early.
- [Graceful Degradation](../graceful-degradation/) and [Fallback](../fallback/): the right choices for non-security features, and the wrong ones for authorization.

## References and further reading

- Jerome H. Saltzer and Michael D. Schroeder, "The Protection of Information in Computer Systems", *Proceedings of the IEEE*, 63(9), 1975. <https://doi.org/10.1109/PROC.1975.9939>
- Michael Howard and David LeBlanc, *Writing Secure Code*, 2nd edition, Microsoft Press, 2002.
- John Viega and Gary McGraw, *Building Secure Software: How to Avoid Security Problems the Right Way*, Addison-Wesley, 2001.
- Yaron Sheffer, Dick Hardt, and Michael B. Jones, "JSON Web Token Best Current Practices", RFC 8725, 2020. <https://www.rfc-editor.org/rfc/rfc8725>
- OWASP, "Authorization Cheat Sheet", OWASP Cheat Sheet Series. <https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- MITRE, "CWE-636: Not Failing Securely". <https://cwe.mitre.org/data/definitions/636.html>
- MITRE, "CWE-1188: Initialization of a Resource with an Insecure Default". <https://cwe.mitre.org/data/definitions/1188.html>
- Matt Bishop, *Computer Security: Art and Science*, 2nd edition, Addison-Wesley, 2018.
- Wikipedia, "Saltzer and Schroeder's design principles". <https://en.wikipedia.org/wiki/Saltzer_and_Schroeder%27s_design_principles>
