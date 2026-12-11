---
title: Threat Modeling
slug: threat-modeling
category: security
kind: pattern
summary: Before you build or change a system, map how data moves through it, ask systematically what can go wrong, and decide what you will do about each threat.
aliases:
  - Architectural Risk Analysis
  - STRIDE Analysis
tags:
  - secure-design
  - risk-analysis
  - stride
  - architecture
related:
  - defense-in-depth
  - principle-of-least-privilege
  - zero-trust-architecture
  - complete-mediation
  - input-validation
  - audit-trail
  - secure-by-default
  - architecture-decision-record
---

# Threat Modeling

## Summary

Threat modeling is a structured design-time conversation about security. You draw how the system works, with its components, data flows, and trust boundaries, then walk that picture with a checklist such as STRIDE to find what an attacker could do, and record a decision for every threat: mitigate, eliminate, transfer, or accept. The output is a short, living document that turns vague worry into a ranked backlog of concrete design changes.

## Also known as

Architectural Risk Analysis, Security Design Review. Teams that use one particular method often name the activity after it: "a STRIDE session", "doing PASTA", or "LINDDUN" for privacy-focused reviews.

## Intent

Find security flaws while they are still cheap to fix, at the whiteboard instead of in production, by reasoning explicitly about what you are protecting, who might attack it, where trust changes hands, and which defenses address which threats.

## Problem

Your team is adding self-service refunds to an e-commerce platform. Customers click "Request refund" in the web app; a refund service checks the order, calls the payment provider, and writes a record to the ledger database. Support agents can also issue refunds from an internal console. The feature ships in three sprints.

Nobody on the team is careless. The API validates input, the database uses parameterized queries, and every endpoint requires a login. Yet nobody has asked the questions that matter for this feature. Can a customer request a refund for someone else's order by changing an ID in the URL? Can the same refund be submitted twice in parallel and paid twice? If a support agent issues a fraudulent refund to a friend, can anyone prove who did it? Does the payment provider's webhook verify its signature, or will the service accept a forged "refund succeeded" message from anyone on the internet? Does the internal console trust the network it sits on?

Each of those is a design flaw rather than a coding bug. Code review and scanners are poor at finding design flaws, because the code faithfully implements a design that never considered the attack. Penetration testing finds some of them, but only after the system is built, when the fix might mean reworking the data model. Without a deliberate step that asks "what can go wrong?" against the design itself, security depends on whoever happens to think of the right question at the right moment.

## Context and forces

- **Design flaws cost more to fix later.** Moving an authorization check or adding an idempotency key is a small change on a diagram and a migration in production.
- **Security expertise is scarce.** Most teams cannot put a security specialist in every design discussion, so the method has to work for ordinary engineers.
- **Attackers think in systems.** They chain small weaknesses across components and trust boundaries, which reviewing one file at a time does not reveal.
- **Brainstorming is uneven.** Unstructured "think like a hacker" sessions find the threats people already know about and miss whole categories.
- **Time is limited.** A method that takes weeks per feature will be skipped. It must scale down to an hour for a small change.
- **Not every threat deserves a fix.** You need a way to rank threats and record accepted risks honestly, so the model drives decisions instead of producing an endless list.

## Solution

Adam Shostack summarizes threat modeling as four questions, which the [Threat Modeling Manifesto](https://www.threatmodelingmanifesto.org/) also adopts:

1. **What are we working on?** Build a model of the system, usually a [data-flow diagram](https://en.wikipedia.org/wiki/Data-flow_diagram) showing external entities (users, third parties), processes (services), data stores, data flows, and [trust boundaries](https://en.wikipedia.org/wiki/Trust_boundary), the lines where data or control passes between parties with different privileges.
2. **What can go wrong?** Walk the diagram with a structured technique. The most common is [STRIDE](https://en.wikipedia.org/wiki/STRIDE_model), created at Microsoft by Loren Kohnfelder and Praerit Garg. Each letter names a threat category and the security property it violates:
   - **Spoofing** violates authentication.
   - **Tampering** violates integrity.
   - **Repudiation** violates [non-repudiation](https://en.wikipedia.org/wiki/Non-repudiation): someone denies an action and you cannot prove otherwise.
   - **Information disclosure** violates confidentiality.
   - **Denial of service** violates availability.
   - **Elevation of privilege** violates authorization.
   Other techniques include [attack trees](https://en.wikipedia.org/wiki/Attack_tree), abuse cases, kill chains, and LINDDUN for privacy threats.
3. **What are we going to do about it?** For each threat, choose a response: mitigate it with a control, eliminate it by removing the feature or data, transfer it to someone better placed (a payment provider, an insurer), or accept it and write down why.
4. **Did we do a good job?** Check that every threat has a decision, that mitigations turned into tickets and tests, and that the model still matches the system after the next change.

The participants are:

- **System model**: the diagram and its element inventory, kept close to the code.
- **Threat catalog**: the technique (STRIDE, attack trees) that structures the search.
- **Threat register**: each threat with its affected element, rating, response, owner, and status.
- **Participants**: the engineers who build the feature, a facilitator, and ideally someone with security experience. The builders matter most; they know where the bodies are buried.

A useful refinement is **STRIDE per element**. Not every category applies to every element: external entities are mostly subject to spoofing and repudiation; data flows to tampering, information disclosure, and denial of service; data stores to tampering, information disclosure, denial of service, and repudiation when they hold logs; processes to all six. Crossing a trust boundary is where threats concentrate, so start there.

## Structure

```mermaid
flowchart LR
    Customer([Customer browser])
    Agent([Support agent])
    Provider([Payment provider])
    subgraph Internet boundary
      Web[Web API]
    end
    subgraph Internal network
      Console[Support console]
      Refunds[Refund service]
      Ledger[(Ledger DB)]
      Audit[(Audit trail)]
    end
    Customer -- "refund request" --> Web
    Agent -- "manual refund" --> Console
    Web --> Refunds
    Console --> Refunds
    Refunds -- "charge reversal" --> Provider
    Provider -- "webhook" --> Refunds
    Refunds --> Ledger
    Refunds --> Audit
```

The diagram is the model for question one. Each arrow that crosses a boundary box is a place to ask all the relevant STRIDE questions. "Customer to Web API" raises spoofing (stolen session) and elevation of privilege (refunding another customer's order). "Payment provider webhook" raises spoofing (forged callbacks) and tampering. "Support console" raises repudiation, which is why the audit trail store appears on the diagram at all. The model does not need to be pretty; it needs to be accurate enough that the team agrees it describes the system.

## Example

Threat models usually live in documents or tools, but keeping a lightweight model as code next to the service has two advantages: it is reviewed in the same pull request as the design change, and a build check can fail when a threat has no decision. This TypeScript sketch generates STRIDE-per-element candidates from the model and enforces that every one has been triaged.

```typescript
type Stride =
  | "spoofing"
  | "tampering"
  | "repudiation"
  | "information-disclosure"
  | "denial-of-service"
  | "elevation-of-privilege";

type ElementKind = "external-entity" | "process" | "data-store" | "data-flow";

interface ModelElement {
  id: string;
  kind: ElementKind;
  description: string;
  crossesTrustBoundary?: boolean; // data flows: triage these first
  holdsLogs?: boolean;            // data stores that hold audit or log data
}

type Response =
  | { kind: "mitigate"; control: string; ticket: string }
  | { kind: "eliminate"; change: string }
  | { kind: "transfer"; to: string }
  | { kind: "accept"; rationale: string; approvedBy: string; reviewBy: string };

interface ThreatDecision {
  elementId: string;
  category: Stride;
  scenario: string;
  severity: "low" | "medium" | "high" | "critical";
  response: Response;
}

const applicable: Record<ElementKind, Stride[]> = {
  "external-entity": ["spoofing", "repudiation"],
  process: [
    "spoofing", "tampering", "repudiation",
    "information-disclosure", "denial-of-service", "elevation-of-privilege",
  ],
  "data-store": ["tampering", "information-disclosure", "denial-of-service"],
  "data-flow": ["tampering", "information-disclosure", "denial-of-service"],
};

export function candidateThreats(elements: ModelElement[]): Array<{ elementId: string; category: Stride }> {
  return elements.flatMap((element) => {
    const categories = [...applicable[element.kind]];
    if (element.kind === "data-store" && element.holdsLogs) categories.push("repudiation");
    return categories.map((category) => ({ elementId: element.id, category }));
  });
}

export function untriaged(elements: ModelElement[], decisions: ThreatDecision[]): string[] {
  const decided = new Set(decisions.map((d) => `${d.elementId}:${d.category}`));
  return candidateThreats(elements)
    .map((t) => `${t.elementId}:${t.category}`)
    .filter((key) => !decided.has(key));
}

export function expiredAcceptances(decisions: ThreatDecision[], today: Date): ThreatDecision[] {
  return decisions.filter(
    (d) => d.response.kind === "accept" && new Date(d.response.reviewBy) < today,
  );
}
```

The refund feature's model and a few of its decisions look like this. A test in the service's suite turns the model into a gate.

```typescript
const refundModel: ModelElement[] = [
  { id: "customer", kind: "external-entity", description: "Customer in a browser" },
  { id: "support-agent", kind: "external-entity", description: "Employee using the support console" },
  { id: "refund-service", kind: "process", description: "Validates and executes refunds" },
  { id: "ledger-db", kind: "data-store", description: "Orders, payments, refunds" },
  { id: "audit-store", kind: "data-store", description: "Append-only audit trail", holdsLogs: true },
  { id: "provider-webhook", kind: "data-flow", description: "Provider to refund service", crossesTrustBoundary: true },
];

const refundDecisions: ThreatDecision[] = [
  {
    elementId: "refund-service",
    category: "elevation-of-privilege",
    scenario: "Customer changes orderId in POST /refunds to refund another customer's order",
    severity: "critical",
    response: { kind: "mitigate", control: "Check order.customerId === session.customerId in the service, not the UI", ticket: "PAY-412" },
  },
  {
    elementId: "provider-webhook",
    category: "tampering",
    scenario: "Attacker posts a forged 'refund.succeeded' webhook",
    severity: "high",
    response: { kind: "mitigate", control: "Verify HMAC signature and timestamp; reject replays older than 5 minutes", ticket: "PAY-415" },
  },
  {
    elementId: "support-agent",
    category: "repudiation",
    scenario: "Agent issues a refund to an accomplice and denies it",
    severity: "high",
    response: { kind: "mitigate", control: "Write actor, reason, and amount to the audit trail; second approval above $500", ticket: "PAY-418" },
  },
  {
    elementId: "refund-service",
    category: "denial-of-service",
    scenario: "Bot floods refund requests to exhaust provider rate limits",
    severity: "medium",
    response: { kind: "accept", rationale: "Per-account rate limit at the gateway already caps this", approvedBy: "security-lead", reviewBy: "2027-06-30" },
  },
  // ...one decision per remaining candidate
];

// threat-model.test.ts
const missing = untriaged(refundModel, refundDecisions);
if (missing.length > 0) {
  throw new Error(`Threat model has untriaged threats: ${missing.join(", ")}`);
}
const stale = expiredAcceptances(refundDecisions, new Date());
if (stale.length > 0) {
  throw new Error(`Accepted risks need review: ${stale.map((d) => d.scenario).join("; ")}`);
}
```

The code does not find threats for you; people do that in the session. What it does is keep the model honest. Adding a new data store to the model without triaging its threats breaks the build, and an accepted risk quietly expires instead of living forever.

## When to use

- You are designing a new system, service, or feature that handles money, personal data, credentials, or privileged operations.
- A change adds or moves a trust boundary: a new external integration, a public endpoint, a webhook, a new tenant model, or a move to a different network.
- You are introducing a new authentication or authorization mechanism.
- Compliance or customers require evidence of secure design (for example, many secure development frameworks expect documented threat analysis).
- After an incident, to find sibling flaws of the one that was exploited.
- At the start of a major refactoring, when the design is open to change anyway.

## When to not use

- As a one-off gate the security team stamps at the end. A model produced after the design is frozen documents risks instead of reducing them.
- For trivial changes inside an existing trust boundary that touch no sensitive data, such as a copy change or an internal refactoring with identical behavior. Update the existing model only if the diagram changes.
- As a substitute for secure coding, dependency scanning, or testing. Threat modeling finds design flaws; it says little about a buffer overflow in a library.
- When nobody who knows the system will attend. A model built by outsiders from documentation misses the real data flows.
- To produce a comprehensive catalog of every conceivable attack. Aim for the threats that matter to this system, ranked, with decisions.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Finds design flaws early, when fixes are cheap | Takes engineering time that feels unproductive to some teams |
| Gives non-specialists a repeatable method (STRIDE, four questions) | Quality depends heavily on the facilitator and participants |
| Produces explicit, reviewable decisions, including accepted risks | Models drift out of date as the system changes |
| Builds shared security understanding across the team | Can devolve into checkbox paperwork with no follow-through |
| Prioritizes security work by actual risk to this system | Ratings are subjective; teams argue about severity |

The central tension is between thoroughness and sustainability. A rigorous model with every element and every category catches more, but costs so much that teams do it once and never update it. A quick model done for every meaningful change catches less per session, but stays current and becomes a habit. Favor the habit. Shostack's own advice is that any threat modeling beats none, and an hour-long session at the whiteboard for each significant design change will find more real problems over a year than one exhaustive exercise that goes stale.

## Implementation notes

- **Start with the diagram, and argue about it.** Disagreement over what the system looks like is itself a finding. Mark trust boundaries explicitly.
- **Timebox sessions.** Sixty to ninety minutes per feature works well. Go element by element across boundaries first.
- **Record decisions, not just threats.** A threat without a response, owner, and ticket is noise. Link mitigations to tickets and, where possible, to tests.
- **Make acceptance explicit and temporary.** Accepted risks need a named approver and a review date, as in the example.
- **Use more than STRIDE when it fits.** Attack trees suit high-value goals ("steal funds"); LINDDUN suits privacy questions; abuse cases suit business logic such as refunds and coupons.
- **Version the model with the code.** A model in the repository is updated in the same pull request as the design. Tools such as OWASP Threat Dragon and the Microsoft Threat Modeling Tool can store models as files.
- **Recheck after change.** Make "did this change the diagram?" a question in design review and in [Code Review](../code-review/) for architectural changes.
- **Gamify to teach.** Microsoft's Elevation of Privilege card game, created by Shostack, is a good way to get a team started.

## Known uses

- Microsoft made threat modeling a required activity in its Security Development Lifecycle (SDL) and publishes the free Microsoft Threat Modeling Tool, which is built around STRIDE.
- OWASP maintains Threat Dragon, an open-source threat modeling tool, and the Threat Modeling Cheat Sheet.
- The Threat Modeling Manifesto (2020) was written by a group of practitioners, including Adam Shostack, to capture shared values and principles of the practice.
- LINDDUN, from KU Leuven, applies a STRIDE-like approach to privacy threats.

## Related patterns

- [Defense in Depth](../defense-in-depth/): threat modeling shows where a single control is the only thing between an attacker and an asset, which is where you add layers.
- [Principle of Least Privilege](../principle-of-least-privilege/): many elevation-of-privilege threats are mitigated by shrinking what each component may do.
- [Zero Trust Architecture](../zero-trust-architecture/): the response when the model shows that the internal network is treated as a trust boundary it cannot uphold.
- [Complete Mediation](../complete-mediation/): the usual mitigation for elevation-of-privilege threats found on every request path.
- [Input Validation](../input-validation/): the first mitigation for tampering threats on data flows that cross a boundary.
- [Audit Trail](../audit-trail/): the standard mitigation for repudiation threats; threat modeling tells you which actions need it.
- [Secure by Default](../secure-by-default/): turns many threats found in configuration into non-issues.
- [Architecture Decision Record](../architecture-decision-record/): a natural home for accepted risks and the reasoning behind major mitigations.

## References and further reading

- Adam Shostack, *Threat Modeling: Designing for Security*, Wiley, 2014. The standard book on the practice, including STRIDE per element and the four-question frame. <https://shostack.org/books/threat-modeling-book>
- Adam Shostack, *Threats: What Every Engineer Should Learn from Star Wars*, Wiley, 2023.
- Izar Tarandach and Matthew J. Coles, *Threat Modeling: A Practical Guide for Development Teams*, O'Reilly, 2020.
- Frank Swiderski and Window Snyder, *Threat Modeling*, Microsoft Press, 2004.
- Tony UcedaVélez and Marco M. Morana, *Risk Centric Threat Modeling: Process for Attack Simulation and Threat Analysis*, Wiley, 2015. Describes the PASTA method.
- Bruce Schneier, "Attack Trees", *Dr. Dobb's Journal*, December 1999.
- Threat Modeling Manifesto, 2020. <https://www.threatmodelingmanifesto.org/>
- OWASP, "Threat Modeling Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Threat_Modeling_Cheat_Sheet.html>
- Microsoft, "Microsoft Threat Modeling Tool", Microsoft Learn. <https://learn.microsoft.com/en-us/azure/security/develop/threat-modeling-tool>
- Wikipedia, "STRIDE model". <https://en.wikipedia.org/wiki/STRIDE_model>
