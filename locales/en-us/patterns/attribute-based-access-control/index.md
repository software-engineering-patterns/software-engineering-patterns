---
title: Attribute-Based Access Control
slug: attribute-based-access-control
category: security
kind: pattern
summary: Decide each access request by evaluating policies over attributes of the subject, the resource, the action, and the environment.
aliases:
  - ABAC
  - Policy-based access control
tags:
  - authorization
  - access-control
  - policy
  - compliance
related:
  - role-based-access-control
  - relationship-based-access-control
  - policy-enforcement-point
  - policy-as-code
  - specification
  - zero-trust-architecture
  - fail-safe-defaults
---

# Attribute-Based Access Control

## Summary

Attribute-based access control (ABAC) grants or denies a request by evaluating rules over attributes: properties of the subject (department, clearance, employment type), the resource (owner, classification, region, amount), the action (read, approve, export), and the environment (time, network, device posture). Instead of asking "does this user have the right role?", ABAC asks "do the facts about this request satisfy the policy?". NIST Special Publication 800-162 is the standard reference.

## Also known as

ABAC, policy-based access control (PBAC). Some vendors use "fine-grained authorization" loosely for ABAC and for relationship-based models alike.

## Intent

Express access rules in terms of the properties that actually make a request acceptable, so that new users, resources, and situations are covered by existing policy without anyone creating a new role or editing an access list.

## Problem

A hospital's clinical records system uses [Role-Based Access Control](../role-based-access-control/): doctors can read patient records, nurses can read and annotate them, billing staff can read billing codes. Then the real requirements arrive.

A doctor may read a patient's chart only while that patient is admitted to the doctor's department, or in an emergency, in which case the access must be flagged for review. Records marked as psychiatric or substance-use require an additional consent attribute. Contractors may access records only from hospital-managed devices. Researchers may read records only for patients enrolled in their approved study, and only de-identified fields.

The team tries roles: `cardiology-doctor`, `cardiology-doctor-emergency`, `contractor-nurse-onsite`. The role count passes 300 and still cannot express "the patient's current ward" because that changes hourly and is a property of the record, not of the user. Every new rule means new roles, new assignments, and a review nobody can complete. This is role explosion, and it is the sign that the decision depends on attributes RBAC cannot see.

## Context and forces

- **Rules depend on the resource and the moment,** not only on who the user is: a record's sensitivity, an invoice's amount, the time of day, the network the request came from.
- **Attributes already exist** in HR systems, the identity provider, resource metadata, and device management. Copying them into roles duplicates them and lets them go stale.
- **Policies change** with regulations, and compliance teams want to read and review them as rules rather than as role matrices.
- **Decisions must be explainable.** "Denied because the record's classification is restricted and the device is unmanaged" must be producible for auditors and support staff.
- **Attribute quality.** A decision is only as trustworthy as its least reliable attribute. Who asserts a user's department, and how fresh is it?
- **Performance.** Fetching attributes from several sources on every request costs latency.
- **Reviewability.** Free-form rules can interact in surprising ways; it can be hard to answer "who can read this record?" in reverse.

## Solution

Describe access as **policies**: rules that combine attribute conditions with an effect (permit or deny). For each request, gather the attributes of the four categories, evaluate every applicable policy, and combine the results with a declared **combining algorithm** such as "deny overrides" (any applicable deny wins) or "permit overrides". If nothing applies, the default is deny.

NIST SP 800-162 and the [XACML](https://en.wikipedia.org/wiki/XACML) standard describe the participants as an architecture that the [Policy Enforcement Point](../policy-enforcement-point/) entry covers in depth:

- **Subject attributes**: identity, department, clearance, employment type, assigned roles (roles become one attribute among many).
- **Resource attributes**: owner, classification, tenant, region, status, amount.
- **Action attributes**: the operation requested, such as `read`, `annotate`, `export`.
- **Environment attributes**: time, network zone, device compliance, threat level, emergency mode.
- **Policy**: a set of rules with targets (which requests they apply to), conditions, and effects.
- **Policy decision point (PDP)**: evaluates policies against attributes and returns a decision, often with obligations such as "log this access for review".
- **Policy information point (PIP)**: fetches attributes the request did not carry.
- **Policy enforcement point (PEP)**: intercepts the request, asks the PDP, and enforces the answer.
- **Policy administration point (PAP)**: where policies are authored, versioned, and deployed.

## Structure

```mermaid
flowchart LR
    Req[Request: subject, action, resource] --> PEP[Policy enforcement point]
    PEP -->|decision request| PDP[Policy decision point]
    PDP --> PIP[Policy information points]
    PIP --> HR[(HR / identity provider)]
    PIP --> Meta[(Resource metadata)]
    PIP --> Env[(Device and network context)]
    PAP[Policy administration point] -->|versioned policies| PDP
    PDP -->|permit or deny plus obligations| PEP
    PEP -->|allowed| Res[Protected resource]
```

The enforcement point sends the PDP whatever attributes it has. The PDP resolves the rest through information points, evaluates every policy whose target matches, combines the effects, and returns a decision with any obligations. Policies arrive from the administration point as versioned artifacts, independent of application deployments. In small systems all of these roles live in one library call; in large ones they are separate services.

## Example

This TypeScript sketch implements a small ABAC engine with typed attributes, policy targets, deny-overrides combining, obligations, and explanations, applied to the hospital rules above.

```typescript
interface Subject {
  id: string;
  roles: readonly string[];
  department: string;
  employment: "staff" | "contractor";
  studyIds: readonly string[];
}

interface PatientRecord {
  patientId: string;
  admittedDepartment: string | null;
  sensitivity: "normal" | "restricted";
  restrictedConsentOnFile: boolean;
  studyIds: readonly string[];
}

interface Environment {
  now: Date;
  deviceManaged: boolean;
  emergencyOverride: boolean;
}

type Action = "read" | "annotate" | "export";

interface AccessRequest {
  subject: Subject;
  action: Action;
  resource: PatientRecord;
  environment: Environment;
}

type Effect = "permit" | "deny";

interface Policy {
  id: string;
  description: string;
  effect: Effect;
  appliesTo: (r: AccessRequest) => boolean; // target
  condition: (r: AccessRequest) => boolean;
  obligations?: readonly string[];
}

interface Decision {
  effect: Effect;
  reasons: string[];
  obligations: string[];
}

export function decide(policies: readonly Policy[], request: AccessRequest): Decision {
  const permits: Policy[] = [];
  const denies: Policy[] = [];
  for (const policy of policies) {
    if (!policy.appliesTo(request) || !policy.condition(request)) continue;
    (policy.effect === "deny" ? denies : permits).push(policy);
  }
  if (denies.length > 0) {
    return { effect: "deny", reasons: denies.map((p) => p.id), obligations: [] };
  }
  if (permits.length > 0) {
    return {
      effect: "permit",
      reasons: permits.map((p) => p.id),
      obligations: [...new Set(permits.flatMap((p) => p.obligations ?? []))],
    };
  }
  return { effect: "deny", reasons: ["no-applicable-policy"], obligations: [] };
}

const isClinician = (r: AccessRequest) => r.subject.roles.some((x) => x === "doctor" || x === "nurse");

export const clinicalPolicies: readonly Policy[] = [
  {
    id: "treating-department",
    description: "Clinicians may read and annotate records of patients admitted to their department",
    effect: "permit",
    appliesTo: (r) => isClinician(r) && (r.action === "read" || r.action === "annotate"),
    condition: (r) => r.resource.admittedDepartment === r.subject.department,
  },
  {
    id: "break-glass",
    description: "In an emergency, doctors may read any record; access is flagged for review",
    effect: "permit",
    appliesTo: (r) => r.subject.roles.includes("doctor") && r.action === "read",
    condition: (r) => r.environment.emergencyOverride,
    obligations: ["flag-for-privacy-review", "notify-patient-privacy-office"],
  },
  {
    id: "research-study",
    description: "Researchers may export records of patients enrolled in their approved study",
    effect: "permit",
    appliesTo: (r) => r.subject.roles.includes("researcher") && r.action === "export",
    condition: (r) => r.resource.studyIds.some((s) => r.subject.studyIds.includes(s)),
    obligations: ["deidentify-output"],
  },
  {
    id: "restricted-needs-consent",
    description: "Restricted records require consent on file, unless in emergency",
    effect: "deny",
    appliesTo: (r) => r.resource.sensitivity === "restricted",
    condition: (r) => !r.resource.restrictedConsentOnFile && !r.environment.emergencyOverride,
  },
  {
    id: "contractors-managed-devices",
    description: "Contractors may only use managed devices",
    effect: "deny",
    appliesTo: (r) => r.subject.employment === "contractor",
    condition: (r) => !r.environment.deviceManaged,
  },
];
```

Usage at the records API. The handler assembles attributes from the authenticated session, the record store, and the device posture header set by the gateway, then enforces the decision and its obligations.

```typescript
declare function loadRecord(patientId: string): Promise<PatientRecord & { body: unknown }>;
declare function recordAuditEvent(event: Record<string, unknown>): Promise<void>;

const obligationHandlers: Record<string, (req: AccessRequest) => Promise<void>> = {
  "flag-for-privacy-review": (req) => recordAuditEvent({ type: "break-glass", subject: req.subject.id, patient: req.resource.patientId }),
  "notify-patient-privacy-office": async () => { /* enqueue a notification */ },
  "deidentify-output": async () => { /* handled by the export pipeline */ },
};

export async function readChart(subject: Subject, patientId: string, environment: Environment) {
  const record = await loadRecord(patientId);
  const request: AccessRequest = { subject, action: "read", resource: record, environment };
  const decision = decide(clinicalPolicies, request);

  await recordAuditEvent({ subject: subject.id, patientId, ...decision });
  if (decision.effect === "deny") {
    throw new Error(`Access denied (${decision.reasons.join(", ")})`);
  }
  for (const obligation of decision.obligations) {
    const handler = obligationHandlers[obligation];
    if (!handler) throw new Error(`Cannot fulfill obligation ${obligation}`); // fail closed
    await handler(request);
  }
  return record.body;
}

const drPatel: Subject = { id: "u-311", roles: ["doctor"], department: "cardiology", employment: "staff", studyIds: [] };
await readChart(drPatel, "p-7781", { now: new Date(), deviceManaged: true, emergencyOverride: false });
```

There are no per-department roles. When Dr. Patel's patient is transferred to oncology, the record's `admittedDepartment` changes and her access ends on the next request, without any administrator action. The obligations matter as much as the permit: if the enforcement point cannot carry out "flag for review", it must deny.

## When to use

- Access depends on properties of the resource or context (classification, amount, region, time, device) that change independently of user assignments.
- You are fighting role explosion: roles have started encoding departments, regions, or limits.
- Regulations demand rules expressed in business terms that compliance staff can review, such as data residency or need-to-know.
- Several applications must apply the same rules consistently, so you want one policy definition and one decision service.
- A [Zero Trust Architecture](../zero-trust-architecture/) requires every request to be judged on identity, device, and context rather than network location.

## When to not use

- Access really does follow a few stable job functions. [Role-Based Access Control](../role-based-access-control/) is simpler to administer and audit.
- Access follows sharing and containment between objects (folders, teams, documents shared with a colleague). Encoding a graph as attributes is awkward; use [Relationship-Based Access Control](../relationship-based-access-control/).
- You need to list everything a user can access, efficiently. Arbitrary attribute conditions are hard to invert into queries.
- The attributes you would depend on are unreliable, unowned, or stale. Bad attributes produce confident wrong decisions.
- A small team with no policy specialists. Free-form policies grow subtle conflicts that nobody notices until an incident.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Expresses contextual rules directly, without role explosion | Harder to answer "who can access X?" or "what can Y access?" |
| New users and resources are covered by existing policies | Decisions depend on the quality and freshness of many attribute sources |
| Policies are reviewable business rules, separate from code | Policy interactions and combining algorithms can surprise authors |
| Supports environment conditions such as device posture and time | Attribute lookups add latency and failure modes to every request |
| Roles can still be used as attributes | Requires policy testing, versioning, and tooling to be safe |

The central tension is between expressiveness and analyzability. The more freely a policy can combine attributes, the fewer roles and exceptions you need, and the harder it becomes to answer the reverse questions that auditors and users ask: who can see this record, and why? Keep policies few and structured, prefer a policy language whose semantics can be analyzed (Cedar was designed for this), and keep a test suite of concrete requests with expected decisions.

## Implementation notes

- **Default deny.** When no policy applies, or an attribute cannot be resolved, deny (see [Fail-Safe Defaults](../fail-safe-defaults/)).
- **Pick a combining algorithm deliberately** and document it. Deny-overrides is the usual safe choice.
- **Know your attribute authorities.** Subject attributes should come from the identity provider or HR system, signed or fetched over trusted channels, never from request parameters the client controls.
- **Treat policies as code**: version them, review them, test them with tables of requests and expected outcomes, and deploy them separately from applications (see [Policy as Code](../policy-as-code/)).
- **Filter lists in the query.** For "show me all records I can read", translate the policy into a database filter (partial evaluation) instead of loading every record and checking each one.
- **Return reasons.** An explanation per decision is essential for debugging, audit, and support.
- **Cache attributes, not decisions, by default.** Cached decisions outlive the attribute changes that should have revoked them.

## Known uses

- AWS Identity and Access Management supports ABAC through tags on principals and resources, compared in policy conditions.
- Open Policy Agent, a Cloud Native Computing Foundation project, evaluates policies written in Rego over JSON input attributes.
- Cedar, an open-source policy language from AWS used by Amazon Verified Permissions, supports both role and attribute conditions with formal analysis tooling.
- XACML 3.0, the OASIS standard, defines an XML policy language and the PEP, PDP, PIP, and PAP architecture used by many enterprise products.
- Microsoft Entra ID Conditional Access evaluates user, device, location, and risk attributes before issuing tokens.

## Related patterns

- [Role-Based Access Control](../role-based-access-control/): the simpler model ABAC generalizes; a role is one subject attribute.
- [Relationship-Based Access Control](../relationship-based-access-control/): decides on relationships in a graph rather than on attribute predicates.
- [Policy Enforcement Point](../policy-enforcement-point/): the interception point that sends requests to the decision point and enforces its answer.
- [Policy as Code](../policy-as-code/): the practice of managing ABAC policies in version control with tests.
- [Specification](../specification/): a domain-level pattern for composable predicates; ABAC rules often look like specifications over a request.
- [Zero Trust Architecture](../zero-trust-architecture/): relies on attribute-driven, per-request decisions.
- [Fail-Safe Defaults](../fail-safe-defaults/): the rule that missing attributes and inapplicable policies deny.

## References and further reading

- Vincent C. Hu, David Ferraiolo, Rick Kuhn, Adam Schnitzer, Kenneth Sandlin, Robert Miller, and Karen Scarfone, "Guide to Attribute Based Access Control (ABAC) Definition and Considerations", NIST Special Publication 800-162, 2014, updated 2019. <https://csrc.nist.gov/pubs/sp/800/162/upd2/final>
- OASIS, "eXtensible Access Control Markup Language (XACML) Version 3.0", OASIS Standard, 2013. <https://docs.oasis-open.org/xacml/3.0/xacml-3.0-core-spec-os-en.html>
- Scott Rose, Oliver Borchert, Stu Mitchell, and Sean Connelly, "Zero Trust Architecture", NIST Special Publication 800-207, 2020. <https://doi.org/10.6028/NIST.SP.800-207>
- AWS, AWS Identity and Access Management User Guide, section on attribute-based access control. <https://docs.aws.amazon.com/IAM/latest/UserGuide/introduction_attribute-based-access-control.html>
- Open Policy Agent documentation. <https://www.openpolicyagent.org/docs/latest/>
- Cedar policy language. <https://www.cedarpolicy.com/>
- OWASP, "Authorization Cheat Sheet", OWASP Cheat Sheet Series. <https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- Wikipedia, "Attribute-based access control". <https://en.wikipedia.org/wiki/Attribute-based_access_control>
