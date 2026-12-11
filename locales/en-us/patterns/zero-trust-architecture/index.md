---
title: Zero Trust Architecture
slug: zero-trust-architecture
category: security
kind: pattern
summary: Grant no implicit trust based on network location; authenticate and authorize every request from its user, workload, and device, using fresh context and a central policy.
aliases:
  - Zero trust
  - Zero trust security model
  - Perimeterless security
tags:
  - access-control
  - identity
  - network-security
  - distributed-systems
related:
  - policy-enforcement-point
  - mutual-tls
  - access-token
  - attribute-based-access-control
  - complete-mediation
  - defense-in-depth
  - multi-factor-authentication
  - principle-of-least-privilege
---

# Zero Trust Architecture

## Summary

Zero trust architecture (ZTA) drops the assumption that anything inside the corporate network is trustworthy. Every request, from a laptop in the office or a service in the same cluster, is authenticated and authorized on its own merits: who the user is, which workload is calling, what state the device is in, and what resource it wants. Decisions come from a central policy and are enforced as close to the resource as possible.

## Also known as

Zero trust, the [zero trust security model](https://en.wikipedia.org/wiki/Zero_trust_security_model), perimeterless security. Google's internal implementation is called BeyondCorp. Products that apply the idea to remote access are often sold as zero trust network access (ZTNA).

## Intent

Remove network location as a source of trust, so that an attacker who gets inside the network gains nothing they could not get from outside it, and so that access to each resource depends on verified identity and current context.

## Problem

A logistics company runs its internal tools the traditional way. Employees connect through a [virtual private network](https://en.wikipedia.org/wiki/Virtual_private_network) (VPN), and once connected they can reach the warehouse dashboard, the HR system, and the payroll service, all of which accept any request from the internal address range. Services call each other over plain HTTP because "it is all internal".

An attacker phishes one warehouse supervisor's VPN password. From that foothold they scan the internal network, find the payroll service, and discover it trusts any caller on the internal subnet. They change the bank account on a dozen employee records. Nothing in the logs looks unusual: the requests came from inside, so they were trusted by construction.

This is [lateral movement](https://en.wikipedia.org/wiki/Lateral_movement_(cybersecurity)), and the perimeter model makes it easy. The firewall was a hard shell around a soft interior. John Kindervag's 2010 Forrester report that named the zero trust model argued exactly this: the network inside the firewall should be treated as hostile, not as a safe zone. The problem got worse as work moved to cloud services, personal devices, and home networks, where "inside" no longer means anything.

## Context and forces

- **The perimeter has dissolved.** Users work from home, services run in several clouds, and partners connect through APIs. There is no single inside to defend.
- **Credentials get stolen.** Phishing, malware, and leaked tokens are routine. A model that trusts anyone who got in once fails badly when one credential leaks.
- **Context changes.** A device that was patched yesterday may be compromised today. A session that was legitimate at 9 a.m. may be hijacked at noon.
- **Every check costs latency and engineering.** Authenticating and authorizing each request, and gathering device and workload signals, adds work to every call path.
- **Legacy systems cannot always participate.** Old applications may not speak modern authentication protocols and need a proxy in front of them.
- **Policy must be consistent.** Hundreds of services each writing their own access logic will drift. Central policy with local enforcement keeps rules coherent.

## Solution

NIST Special Publication 800-207 describes zero trust as a set of tenets and a logical architecture. In plain terms, the tenets are: treat every data source and service as a resource; secure all communication regardless of network location; grant access per session; decide access by dynamic policy that includes the identity of the client, the application, and observable state; monitor the integrity and security posture of all assets; enforce authentication and authorization strictly and dynamically before access; and collect as much information as possible to improve security posture over time.

The logical components from SP 800-207 are:

- **Policy engine (PE)**: decides whether to grant access to a resource, using policy plus inputs such as identity, device posture, threat intelligence, and activity logs.
- **Policy administrator (PA)**: carries out the engine's decision by establishing or tearing down the session, for example issuing a short-lived credential. Together the PE and PA form the policy decision point.
- **[Policy Enforcement Point](../policy-enforcement-point/) (PEP)**: sits in the request path, in front of the resource, and allows or blocks traffic based on the decision.
- **Subject, workload, and device**: the user, the calling software, and the machine it runs on. Each has a verified identity.
- **Signal sources**: identity provider, device management, certificate authority, threat feeds, and logs.

The practical building blocks are strong user authentication (usually with [Multi-Factor Authentication](../multi-factor-authentication/)), workload identity through [Mutual TLS](../mutual-tls/) with short-lived certificates, signed [Access Tokens](../access-token/) that carry user claims between services, device posture checks, and attribute-based policies evaluated on every request. Zero trust applies [Complete Mediation](../complete-mediation/) at network scale.

Zero trust is not the same as [Defense in Depth](../defense-in-depth/). Defense in depth stacks layers of controls; a perimeter firewall plus internal trust is a defense-in-depth design that is not zero trust. Zero trust specifically removes implicit trust in network location, and it fits well inside a layered defense. Network segmentation and microsegmentation still help in a zero trust design, as a way to limit blast radius, but they are no longer the basis for granting access.

## Structure

```mermaid
flowchart LR
    U[User on device] -->|request + token| PEP[Policy enforcement point]
    S[Calling workload] -->|mTLS identity| PEP
    PEP -->|access request| PE[Policy engine]
    IdP[Identity provider] --> PE
    MDM[Device management] --> PE
    TI[Threat signals] --> PE
    PE -->|decision| PA[Policy administrator]
    PA -->|allow or deny| PEP
    PEP -->|allowed requests only| R[(Resource)]
    PEP --> L[Decision log]
```

Every request reaches the resource only through an enforcement point. The enforcement point gathers what it knows (user token, workload certificate, device attestation, requested action) and asks the policy engine. The engine combines that with signals from the identity provider, device management, and threat feeds, and returns a decision. The enforcement point applies it and logs it. Nothing about the request's source address appears anywhere in the decision.

## Example

This enforcement point guards the payroll service. Workload identity comes from the client certificate already verified by the mutual TLS handshake, user identity from a signed token, and device posture from the device management service. A small policy engine evaluates rules and denies by default.

```typescript
import { X509Certificate } from "node:crypto";

export interface Subject {
  userId: string;
  groups: readonly string[];
  authTime: Date;
  authMethods: readonly string[]; // the "amr" claim, for example ["pwd", "mfa"]
}

export interface DevicePosture {
  deviceId: string;
  managed: boolean;
  diskEncrypted: boolean;
  daysSincePatch: number;
}

export type Action = "read" | "write";

export interface AccessRequest {
  subject: Subject;
  workloadId: string; // SPIFFE ID of the calling service
  device: DevicePosture | null;
  resource: string;
  action: Action;
  at: Date;
}

export type Decision =
  | { allow: true; rule: string; obligations: readonly string[] }
  | { allow: false; rule: string; reason: string };

export interface PolicyRule {
  name: string;
  appliesTo(request: AccessRequest): boolean;
  evaluate(request: AccessRequest): Decision;
}

export class PolicyEngine {
  constructor(private readonly rules: readonly PolicyRule[]) {}

  decide(request: AccessRequest): Decision {
    const rule = this.rules.find((r) => r.appliesTo(request));
    return rule ? rule.evaluate(request) : { allow: false, rule: "default", reason: "no rule grants this access" };
  }
}

const isHealthy = (d: DevicePosture | null): d is DevicePosture =>
  d !== null && d.managed && d.diskEncrypted && d.daysSincePatch <= 14;

const recentMfa = (s: Subject, at: Date, maxMinutes: number): boolean =>
  s.authMethods.includes("mfa") && at.getTime() - s.authTime.getTime() <= maxMinutes * 60_000;

const PAYROLL_WEB = "spiffe://corp.example/ns/hr/sa/payroll-web";

export const payrollPolicy = new PolicyEngine([
  {
    name: "payroll-write",
    appliesTo: (r) => r.resource.startsWith("payroll/") && r.action === "write",
    evaluate: (r) => {
      if (r.workloadId !== PAYROLL_WEB) return { allow: false, rule: "payroll-write", reason: "untrusted calling workload" };
      if (!r.subject.groups.includes("payroll-admins")) return { allow: false, rule: "payroll-write", reason: "not a payroll admin" };
      if (!isHealthy(r.device)) return { allow: false, rule: "payroll-write", reason: "device not compliant" };
      if (!recentMfa(r.subject, r.at, 15)) return { allow: false, rule: "payroll-write", reason: "step-up MFA required" };
      return { allow: true, rule: "payroll-write", obligations: ["notify-employee"] };
    },
  },
  {
    name: "payroll-read",
    appliesTo: (r) => r.resource.startsWith("payroll/") && r.action === "read",
    evaluate: (r) => {
      const staff = r.subject.groups.some((g) => g === "hr-staff" || g === "payroll-admins");
      if (!staff || r.workloadId !== PAYROLL_WEB) return { allow: false, rule: "payroll-read", reason: "not HR staff via payroll-web" };
      // Unmanaged devices may read, but the response is watermarked and downloads are disabled.
      return { allow: true, rule: "payroll-read", obligations: isHealthy(r.device) ? [] : ["watermark", "no-download"] };
    },
  },
]);

export function workloadIdFrom(peerCertificatePem: string): string {
  // The TLS layer has already verified the chain; here we only read the identity.
  const san = new X509Certificate(peerCertificatePem).subjectAltName ?? "";
  const uri = san.split(", ").find((entry) => entry.startsWith("URI:spiffe://"));
  if (!uri) throw new Error("peer certificate has no SPIFFE ID");
  return uri.slice("URI:".length);
}
```

Here is the enforcement point that wraps each handler. It never looks at the source IP address.

```typescript
export interface IncomingRequest {
  method: string;
  path: string;
  peerCertificatePem: string | undefined;
  headers: Readonly<Record<string, string | undefined>>;
}

export interface Reply {
  status: number;
  body: string;
}

interface TokenVerifier {
  verify(bearerToken: string): Promise<Subject>; // checks signature, issuer, audience, expiry
}

interface DeviceRegistry {
  postureFor(attestation: string): Promise<DevicePosture | null>;
}

interface DecisionLog {
  write(entry: { request: AccessRequest; decision: Decision }): void;
}

type Handler = (request: IncomingRequest, subject: Subject, obligations: readonly string[]) => Promise<Reply>;

export function enforce(
  deps: { tokens: TokenVerifier; devices: DeviceRegistry; policy: PolicyEngine; log: DecisionLog },
  handler: Handler,
): (request: IncomingRequest) => Promise<Reply> {
  return async (request) => {
    const bearer = request.headers["authorization"]?.replace(/^Bearer /, "");
    if (!bearer || !request.peerCertificatePem) return { status: 401, body: "authentication required" };

    let access: AccessRequest;
    try {
      const attestation = request.headers["x-device-attestation"];
      access = {
        subject: await deps.tokens.verify(bearer),
        workloadId: workloadIdFrom(request.peerCertificatePem),
        device: attestation ? await deps.devices.postureFor(attestation) : null,
        resource: request.path.replace(/^\/+/, ""),
        action: request.method === "GET" ? "read" : "write",
        at: new Date(),
      };
    } catch {
      return { status: 401, body: "invalid credentials" };
    }

    const decision = deps.policy.decide(access);
    deps.log.write({ request: access, decision });
    if (!decision.allow) return { status: 403, body: decision.reason };
    return handler(request, access.subject, decision.obligations);
  };
}

declare const tokens: TokenVerifier;
declare const devices: DeviceRegistry;
declare const decisionLog: DecisionLog;
declare function updateBankAccount(path: string, actor: string): Promise<void>;

export const updatePayroll = enforce({ tokens, devices, policy: payrollPolicy, log: decisionLog }, async (request, subject) => {
  await updateBankAccount(request.path, subject.userId);
  return { status: 204, body: "" };
});
```

In the phishing story, the stolen VPN password now gets the attacker very little. They have no token with the `payroll-admins` group, no managed device, no fresh second factor, and no certificate for the `payroll-web` workload. Even a fully compromised supervisor account can only do what that supervisor could do, from a healthy device, and every attempt lands in the decision log.

In production the policy engine is often a separate service or a policy library such as Open Policy Agent, evaluated in a sidecar; the in-process engine above keeps the example readable. Certificates come from a workload identity system such as SPIFFE and rotate every few hours.

## When to use

- Workforces that are remote or hybrid and use cloud-hosted applications.
- Microservice platforms where many services call each other and one compromised service must not reach everything.
- Environments with sensitive data (payroll, health records, payments) where lateral movement would be catastrophic.
- Organizations with regulatory or contractual zero trust requirements, such as United States federal agencies under OMB memorandum M-22-09.
- Replacing a VPN that grants broad network access with per-application access.

## When to not use

- As a product you can buy in one purchase. Zero trust is an architecture and a program; a vendor gateway in front of an unchanged flat network is a perimeter with a new name.
- For a small, single-application system where one authenticated, authorized entry point already mediates every access. You may already have most of the benefit.
- For isolated control systems with no network path to the outside, where physical isolation is the stronger control and per-request identity infrastructure adds risk.
- When you lack a reliable identity provider and asset inventory. Fix those first; zero trust policy built on unreliable identity is guesswork.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Stolen network access no longer implies access to resources | Requires mature identity for users, workloads, and devices |
| Limits lateral movement and blast radius | Adds latency and dependencies to every request path |
| Works the same for office, home, and cloud | Policy engine and identity provider become critical dependencies |
| Central, auditable policy with a log of every decision | Legacy applications need proxies or rewrites |
| Context-aware decisions (device health, MFA freshness) | Large, multi-year migration with organizational change |

The central tension is between assurance and dependency. Checking everything on every request removes implicit trust, and it also makes your identity provider, certificate authority, and policy engine part of every request's critical path. If they fail, everything fails closed. Resolve it by treating those components as tier-zero infrastructure with their own redundancy, by caching short-lived decisions and credentials close to enforcement points, and by migrating incrementally, starting with the most valuable resources.

## Implementation notes

- **Start with identity and inventory.** You cannot write policy about users, devices, and services you cannot identify.
- **Use short-lived credentials.** Certificates and tokens that expire in minutes or hours limit the value of theft and make revocation less critical.
- **Fail closed, but plan for it.** When the policy engine is unreachable, deny. Then make sure it is rarely unreachable.
- **Keep policy out of application code.** Express it with [Attribute-Based Access Control](../attribute-based-access-control/) rules or policy as code, versioned and tested like software.
- **Log every decision.** Allowed and denied requests, with the inputs, are your best signal for both incident response and policy tuning.
- **Apply least privilege per request.** Zero trust gives you the context to grant exactly what each request needs, which is the [Principle of Least Privilege](../principle-of-least-privilege/) applied continuously.
- **Use a maturity model.** CISA's Zero Trust Maturity Model breaks the journey into pillars (identity, devices, networks, applications and workloads, data) and stages, which helps sequence the work.

## Known uses

- Google's BeyondCorp moved employee access from a privileged network to per-request checks of user and device, as described in a series of papers starting in 2014.
- United States federal agencies are directed by OMB memorandum M-22-09 (2022) to move toward zero trust architectures, with CISA's maturity model as guidance.
- Microsoft Entra Conditional Access evaluates user, device, location, and risk signals for each sign-in to Microsoft and connected applications.
- SPIFFE and its reference implementation SPIRE issue short-lived workload identities used for mutual TLS between services.
- Service meshes such as Istio enforce mutual TLS and per-request authorization policies between services.

## Related patterns

- [Policy Enforcement Point](../policy-enforcement-point/): the component in the request path that applies zero trust decisions.
- [Mutual TLS](../mutual-tls/): authenticates both ends of every connection, the usual basis for workload identity.
- [Access Token](../access-token/): carries verified user identity and claims between services.
- [Attribute-Based Access Control](../attribute-based-access-control/): the policy model that uses context such as device posture and time.
- [Complete Mediation](../complete-mediation/): the 1975 principle that every access be checked, which zero trust applies across the network.
- [Defense in Depth](../defense-in-depth/): layered controls; zero trust removes the trusted interior those layers often assumed.
- [Multi-Factor Authentication](../multi-factor-authentication/): strong user authentication is a prerequisite.
- [Principle of Least Privilege](../principle-of-least-privilege/): per-request decisions make narrow grants practical.

## References and further reading

- Scott Rose, Oliver Borchert, Stu Mitchell, and Sean Connelly, *Zero Trust Architecture*, NIST Special Publication 800-207, 2020. <https://csrc.nist.gov/pubs/sp/800/207/final>
- John Kindervag, "No More Chewy Centers: Introducing the Zero Trust Model of Information Security", Forrester Research, 2010.
- Rory Ward and Betsy Beyer, "BeyondCorp: A New Approach to Enterprise Security", *;login:*, vol. 39, no. 6, 2014. <https://research.google/pubs/beyondcorp-a-new-approach-to-enterprise-security/>
- Evan Gilman and Doug Barth, *Zero Trust Networks: Building Secure Systems in Untrusted Networks*, O'Reilly, 2017.
- CISA, *Zero Trust Maturity Model*, version 2.0, 2023. <https://www.cisa.gov/zero-trust-maturity-model>
- Office of Management and Budget, "Moving the U.S. Government Toward Zero Trust Cybersecurity Principles", memorandum M-22-09, 2022. <https://www.whitehouse.gov/wp-content/uploads/2022/01/M-22-09.pdf>
- UK National Cyber Security Centre, "Zero trust architecture design principles". <https://www.ncsc.gov.uk/collection/zero-trust-architecture>
- Microsoft, "Zero Trust as a security foundation", Microsoft Learn. <https://learn.microsoft.com/en-us/security/zero-trust/zero-trust-overview>
- SPIFFE project documentation. <https://spiffe.io/>
- Wikipedia, "Zero trust security model". <https://en.wikipedia.org/wiki/Zero_trust_security_model>
