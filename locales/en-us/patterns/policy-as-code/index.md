---
title: Policy as Code
slug: policy-as-code
category: devops
kind: pattern
summary: Write organizational rules for security, compliance, and operations as versioned, tested code that tools evaluate automatically against changes and running systems.
aliases:
  - Compliance as Code
  - Guardrails as Code
tags:
  - devops
  - security
  - compliance
  - governance
related:
  - infrastructure-as-code
  - gitops
  - policy-enforcement-point
  - attribute-based-access-control
  - deployment-pipeline
  - fail-safe-defaults
  - defense-in-depth
  - audit-trail
---

# Policy as Code

## Summary

Policy as code expresses rules such as "storage buckets must not be public", "production databases need deletion protection", or "containers must not run as root" as machine-readable code. That code lives in version control, has tests, and is evaluated automatically: in pull requests, in deployment pipelines, at admission into a cluster, and against running resources. A violation blocks or flags the change with a precise explanation instead of waiting for a human reviewer to notice it.

## Also known as

Compliance as code, guardrails as code. Some vendors call the enforcing component a "policy engine" and the rules "policies" or "constraints".

## Intent

Turn written rules into executable checks that run consistently on every change, so that governance scales with the rate of change and violations are caught before they reach production.

## Problem

A retailer moves to the cloud and adopts [Infrastructure as Code](../infrastructure-as-code/). Thirty product teams now ship infrastructure changes daily. The security team maintains a forty-page wiki of rules: encrypt data at rest, never open SSH to the internet, tag every resource with a cost center, only use approved regions, retain audit logs for a year.

Enforcement happens in a weekly architecture review and a quarterly audit. The review is a queue; teams wait days for a security engineer to read their plans. Reviewers are tired and inconsistent: one approves a public bucket because the description says "static assets", another rejects the same thing. The quarterly audit finds forty violations that have been live for weeks, including a database snapshot shared publicly. Each finding becomes a ticket that competes with feature work.

The rules are reasonable. The problem is that they are prose, applied by people, after the fact. Prose is ambiguous, people do not scale to thirty teams, and "after the fact" means the exposure has already happened.

## Context and forces

- **Change volume outgrows manual review.** Automated delivery produces more changes than any review board can read carefully.
- **Rules must be applied consistently.** Two reviewers reading the same rule should not reach different verdicts.
- **Feedback should come early.** A violation found in a pull request costs minutes; one found in an audit costs days and carries risk.
- **Rules change.** New regulations, new services, and lessons from incidents all add or adjust rules, and those changes need review too.
- **Exceptions are real.** Some workloads legitimately need what a rule forbids, and the exception must be explicit, owned, and expiring.
- **Over-blocking breeds workarounds.** If policies are noisy or opaque, teams route around them.
- **Several enforcement points exist.** Code review, pipeline, deploy-time admission, and runtime scanning each catch different things.

## Solution

Write each rule as a small, pure decision function over structured input: a planned infrastructure change, a Kubernetes manifest, an API request, or an inventory of running resources. The function returns allow or deny, with a human-readable reason. Store the policies in version control, test them with example inputs, and evaluate them automatically at every point where a change could slip through.

The key move is decoupling decision from enforcement. A policy engine makes decisions; enforcement points (a CI job, a Kubernetes admission webhook, a cloud provider's policy service) ask the engine and act on the answer. The same rule can then run early in a pull request as advice and later at admission as a hard gate.

The participants are:

- **Policy**: a rule in a policy language (Rego for Open Policy Agent, Sentinel, Cedar, Kyverno's YAML) or a general-purpose language, with metadata such as severity and owner.
- **Input document**: the structured data under evaluation, for example a Terraform plan exported as JSON.
- **Policy engine**: evaluates policies against input and returns decisions.
- **Enforcement point**: the place that asks for a decision and blocks, warns, or records. In access-control terms this is a [Policy Enforcement Point](../policy-enforcement-point/).
- **Exceptions register**: a versioned list of approved waivers, each with a reason, an owner, and an expiry date.
- **Policy tests**: example inputs with expected decisions, run in the policy repository's own pipeline.

## Structure

```mermaid
flowchart LR
    PolicyRepo[(Policy repo: rules, tests, exceptions)] --> Engine[Policy engine]
    Change[IaC change or manifest] --> CI[Pull request check]
    CI -->|plan as JSON| Engine
    Engine -->|deny with reasons| CI
    Deploy[Cluster or cloud API] --> Admission[Admission control]
    Admission -->|object| Engine
    Engine -->|allow or deny| Admission
    Scanner[Runtime scanner] -->|inventory| Engine
    Engine -->|findings| Report[Compliance report]
```

The same policy repository feeds every enforcement point. In a pull request, the pipeline converts the proposed change to structured input and asks the engine; denials appear as review comments with reasons. At deploy time, admission control asks again, which catches anything that bypassed the pipeline. A periodic scanner evaluates running resources to catch drift and resources created before the rule existed. Each point is optional on its own, and together they give [Defense in Depth](../defense-in-depth/).

## Example

Teams often write policies in Rego and evaluate them with Open Policy Agent or Conftest. To keep the mechanism visible, this example implements a small policy engine in TypeScript that evaluates the JSON form of a Terraform plan (produced by `terraform show -json plan.out`). Each policy is a pure function from one resource change to zero or more violations.

```typescript
type Action = "create" | "update" | "delete" | "read" | "no-op";

export interface ResourceChange {
  address: string;  // for example "aws_s3_bucket.invoices"
  type: string;
  change: { actions: Action[]; after: Record<string, unknown> | null };
}

export interface Plan {
  resource_changes?: ResourceChange[];
}

export interface Violation {
  policyId: string;
  address: string;
  severity: "deny" | "warn";
  message: string;
}

export interface Policy {
  id: string;
  severity: "deny" | "warn";
  appliesTo: (rc: ResourceChange) => boolean;
  check: (rc: ResourceChange) => string | undefined; // reason if violated
}

export interface Exception {
  policyId: string;
  address: string;
  reason: string;
  expires: string; // ISO date
}

const creatingOrUpdating = (rc: ResourceChange) =>
  rc.change.actions.includes("create") || rc.change.actions.includes("update");

export const policies: Policy[] = [
  {
    id: "storage-no-public-acl",
    severity: "deny",
    appliesTo: (rc) => rc.type === "aws_s3_bucket_acl" && creatingOrUpdating(rc),
    check: (rc) => {
      const acl = rc.change.after?.["acl"];
      return acl === "public-read" || acl === "public-read-write" ? `ACL "${acl}" makes the bucket public` : undefined;
    },
  },
  {
    id: "db-deletion-protection",
    severity: "deny",
    appliesTo: (rc) => rc.type === "aws_db_instance" && creatingOrUpdating(rc),
    check: (rc) => (rc.change.after?.["deletion_protection"] === true ? undefined : "deletion_protection must be true"),
  },
  {
    id: "no-stateful-replacement",
    severity: "deny",
    appliesTo: (rc) => ["aws_db_instance", "aws_s3_bucket", "aws_dynamodb_table"].includes(rc.type),
    check: (rc) =>
      rc.change.actions.includes("delete") && rc.change.actions.includes("create")
        ? "this change replaces a stateful resource and would destroy its data"
        : undefined,
  },
  {
    id: "cost-center-tag",
    severity: "warn",
    appliesTo: (rc) => creatingOrUpdating(rc) && rc.change.after !== null && "tags" in rc.change.after,
    check: (rc) => {
      const tags = (rc.change.after?.["tags"] ?? {}) as Record<string, string>;
      return tags["cost-center"] ? undefined : 'missing "cost-center" tag';
    },
  },
];

export function evaluate(plan: Plan, rules: Policy[], exceptions: Exception[], today = new Date()): Violation[] {
  const waived = (policyId: string, address: string) =>
    exceptions.some((e) => e.policyId === policyId && e.address === address && new Date(e.expires) > today);

  return (plan.resource_changes ?? []).flatMap((rc) =>
    rules
      .filter((p) => p.appliesTo(rc))
      .flatMap((p) => {
        const reason = p.check(rc);
        if (!reason || waived(p.id, rc.address)) return [];
        return [{ policyId: p.id, address: rc.address, severity: p.severity, message: reason }];
      }),
  );
}
```

The pipeline step reads the plan, evaluates it, prints every finding, and fails only on `deny`:

```typescript
import { readFile } from "node:fs/promises";

const plan = JSON.parse(await readFile("plan.json", "utf8")) as Plan;
const exceptions = JSON.parse(await readFile("policy/exceptions.json", "utf8")) as Exception[];

const violations = evaluate(plan, policies, exceptions);
for (const v of violations) {
  console.log(`[${v.severity.toUpperCase()}] ${v.policyId} ${v.address}: ${v.message}`);
}

if (violations.some((v) => v.severity === "deny")) {
  console.error("Policy check failed. Fix the change or request a time-limited exception.");
  process.exitCode = 1;
}
```

Policies are code, so they get tests like any other code:

```typescript
import { describe, expect, it } from "vitest";

describe("db-deletion-protection", () => {
  const change = (after: Record<string, unknown>): Plan => ({
    resource_changes: [{ address: "aws_db_instance.orders", type: "aws_db_instance", change: { actions: ["create"], after } }],
  });

  it("denies a database without deletion protection", () => {
    expect(evaluate(change({ deletion_protection: false }), policies, [])).toContainEqual(
      expect.objectContaining({ policyId: "db-deletion-protection", severity: "deny" }),
    );
  });

  it("honors an unexpired exception", () => {
    const waiver = { policyId: "db-deletion-protection", address: "aws_db_instance.orders", reason: "ephemeral load test", expires: "2099-01-01" };
    expect(evaluate(change({ deletion_protection: false }), policies, [waiver])).toEqual([]);
  });
});
```

## When to use

- Many teams change infrastructure or deploy workloads, and central review has become a bottleneck or a rubber stamp.
- You have rules that can be decided from structured data: configuration values, tags, regions, network exposure, image sources.
- Regulators or customers ask you to demonstrate that controls are enforced, not only documented.
- The same rule must hold across several platforms or enforcement points.
- You have had incidents caused by changes a simple rule would have caught.

## When to not use

- For judgments that need context a machine cannot see, such as whether an architecture is appropriate for a business need. Keep humans for those.
- When your rules are still unsettled. Codifying a policy that changes weekly creates churn; run it in warn-only mode until it stabilizes.
- For a small team with a handful of resources, where a checklist in the pull request template is cheaper.
- As a substitute for secure defaults. If a platform module creates encrypted, private resources by default, that is better than a policy that rejects the insecure ones; see [Fail-Safe Defaults](../fail-safe-defaults/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Consistent, instant verdicts on every change | Policies are code and need ownership, testing, and maintenance |
| Feedback arrives in the pull request, not the audit | Policy languages such as Rego have a learning curve |
| Rules are versioned, reviewed, and auditable | Noisy or opaque policies drive teams to work around them |
| Same rule runs at several enforcement points | Rules see only the data they are given; gaps are invisible |
| Explicit, expiring exceptions instead of silent ones | Central policy teams can become a new bottleneck |

The central tension is between strictness and flow. Every policy that blocks prevents a class of mistakes and also stops some legitimate change that the author did not anticipate. Policies earn trust when their messages are precise, when they start in warn mode and graduate to deny, and when exceptions are easy to request and automatically expire. Treat false positives as bugs in the policy, not as the user's problem.

## Implementation notes

- **Shift left, then enforce right.** Run policies in pull requests for fast feedback, and again at admission or deploy time, because pipelines can be bypassed.
- **Write messages for the person who will read them.** Say what is wrong, why the rule exists, and how to fix it. Link to the policy source.
- **Version policies and pin them.** Pipelines should evaluate a known policy version, so a policy change does not break unrelated builds without warning.
- **Use severity levels.** Introduce new rules as warnings, measure how often they fire, then promote them to denials.
- **Make exceptions data.** Keep them in version control with an owner and expiry, and report on them; an exception list that only grows is a signal.
- **Test both directions.** Each policy needs at least one input that passes and one that fails, as in the example.
- **Separate from access control.** Policy as code is a delivery practice for any rule. [Attribute-Based Access Control](../attribute-based-access-control/) and [Role-Based Access Control](../role-based-access-control/) are models for authorization decisions, which policy engines such as Open Policy Agent and Cedar can also implement. The difference is purpose: governance of changes versus who may do what at request time.
- **Do not forget runtime.** Resources created by consoles, older pipelines, or other accounts never pass through your pull request checks. Scan running state with the same rules.

## Known uses

- Open Policy Agent, a CNCF graduated project, evaluates policies written in Rego and is used in pipelines, API gateways, and Kubernetes.
- Conftest runs Open Policy Agent policies against structured configuration files such as Terraform plans and Kubernetes manifests.
- OPA Gatekeeper and Kyverno enforce policies as Kubernetes admission controllers.
- HashiCorp Sentinel enforces policies in Terraform Cloud and other HashiCorp products.
- Azure Policy and AWS Config rules evaluate cloud resources against declared rules continuously.
- Cedar is an open source policy language from AWS for authorization decisions.

## Related patterns

- [Infrastructure as Code](../infrastructure-as-code/): produces the machine-readable changes that policies evaluate.
- [GitOps](../gitops/): policies run on pull requests to the configuration repository and at admission in the cluster.
- [Policy Enforcement Point](../policy-enforcement-point/): the component that asks for and enforces a decision; policy as code supplies the decision logic.
- [Attribute-Based Access Control](../attribute-based-access-control/): an authorization model often implemented with the same engines.
- [Deployment Pipeline](../deployment-pipeline/): the most common place to run policy checks.
- [Fail-Safe Defaults](../fail-safe-defaults/): prevention by default, complementing detection by policy.
- [Defense in Depth](../defense-in-depth/): multiple enforcement points are a layered defense.
- [Audit Trail](../audit-trail/): policy decisions and exceptions are audit evidence.

## References and further reading

- Open Policy Agent documentation. <https://www.openpolicyagent.org/docs>
- Open Policy Agent, "Terraform" (using OPA to test Terraform plans). <https://www.openpolicyagent.org/docs/terraform>
- Jimmy Ray, *Policy as Code: Improving Cloud Native Security*, O'Reilly Media, 2024.
- HashiCorp, "JSON output format", Terraform documentation. <https://developer.hashicorp.com/terraform/internals/json-format>
- HashiCorp, Sentinel documentation. <https://developer.hashicorp.com/sentinel>
- Kubernetes documentation, "Admission Control in Kubernetes". <https://kubernetes.io/docs/reference/access-authn-authz/admission-controllers/>
- Microsoft, "Overview of Azure Policy", Microsoft Learn. <https://learn.microsoft.com/en-us/azure/governance/policy/overview>
- Conftest documentation. <https://www.conftest.dev/>
- Kief Morris, *Infrastructure as Code: Dynamic Systems for the Cloud Age*, 2nd edition, O'Reilly Media, 2020.
