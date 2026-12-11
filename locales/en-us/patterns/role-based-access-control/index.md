---
title: Role-Based Access Control
slug: role-based-access-control
category: security
kind: pattern
summary: Grant permissions to named roles that mirror job functions, then grant users roles, so access follows what people do rather than who they are.
aliases:
  - RBAC
  - Role-based security
tags:
  - authorization
  - access-control
  - identity
  - enterprise
related:
  - attribute-based-access-control
  - relationship-based-access-control
  - policy-enforcement-point
  - principle-of-least-privilege
  - separation-of-privilege
  - multitenancy
  - audit-trail
---

# Role-Based Access Control

## Summary

Role-based access control (RBAC) puts a layer of named roles between users and permissions. Administrators define roles that match job functions ("support agent", "warehouse manager"), attach permissions to roles, and assign users to roles; a user may perform an operation if any of their roles grants it. It is the most widely deployed [authorization](https://en.wikipedia.org/wiki/Authorization) model in business software because it matches how organizations already think about responsibility.

## Also known as

RBAC, role-based security. The model was formalized by David Ferraiolo and Richard Kuhn at NIST in 1992 and standardized as ANSI INCITS 359 in 2004.

## Intent

Make access decisions manageable at organizational scale by expressing them as stable job functions, so that hiring, transfers, and departures change a handful of role assignments instead of hundreds of individual permissions.

## Problem

A wholesale distributor's order management system started with per-user permissions. Each employee had a row of checkboxes: `orders.view`, `orders.refund`, `inventory.adjust`, `pricing.edit`, and forty more. When Maria joined the returns team, an administrator copied the checkboxes from a colleague. When she moved to purchasing a year later, someone added the purchasing permissions and nobody removed the returns ones.

Three years in, the auditors ask two questions. "Who can issue refunds over $10,000?" requires scanning every user's checkboxes. "Why can this purchasing clerk approve refunds?" has no answer anyone remembers. Permission sprawl (sometimes called privilege creep) has left dozens of people with rights they no longer need, and the next new hire will get whatever their template colleague happened to accumulate. The checklist model scales with users times permissions, and nobody can reason about a matrix that size.

## Context and forces

- **Organizations think in job functions.** Managers can say "the returns team needs to refund orders" far more easily than they can review 40 checkboxes per person.
- **People change jobs more often than jobs change.** The set of duties called "returns agent" is stable for years; the people in it are not.
- **Auditors need answerable questions.** "Who holds the refund permission, and through which role?" must have a quick, provable answer.
- **Least privilege.** Each user should hold only the rights their current duties require (see [Principle of Least Privilege](../principle-of-least-privilege/)).
- **Separation of duties.** Some combinations, such as creating a vendor and approving payments to that vendor, must not land on one person.
- **Context matters sometimes.** "Managers may approve refunds, but only for their own region" does not fit a pure role check.
- **Simplicity.** Developers need a check they can call everywhere without a remote round trip or a policy language.

## Solution

Introduce **roles** as the unit of assignment. Permissions are granted only to roles; users acquire permissions only through roles. The authorization question becomes: does any role assigned to this user carry this permission?

The NIST model defines four levels, and most systems use the first two or three:

- **Core RBAC**: users, roles, permissions (operation plus object type), user-to-role assignments, role-to-permission assignments, and sessions in which a user activates some of their roles.
- **Hierarchical RBAC**: roles inherit from other roles, so "returns lead" includes everything "returns agent" has, plus more.
- **Static separation of duty**: constraints that forbid assigning conflicting roles to the same user.
- **Dynamic separation of duty**: constraints that forbid activating conflicting roles in the same session, even if the user holds both.

The participants are:

- **User**: a person or service identity.
- **Role**: a named job function, defined by the organization.
- **Permission**: an approved operation on a type of resource, such as `refund:approve`.
- **Assignments**: the two many-to-many relations, user to role and role to permission.
- **Authorization check**: a function, usually called at a [Policy Enforcement Point](../policy-enforcement-point/), that answers "may this user do this?".

RBAC answers questions about operations on resource types. It does not, by itself, say which individual orders a user may touch. Scoping by tenant, region, or ownership is usually added with role assignments scoped to a resource (such as "manager of region EU") or by combining RBAC with attributes or relationships.

## Structure

```mermaid
classDiagram
    class User {
      id
    }
    class Role {
      name
      inherits: Role[]
    }
    class Permission {
      action
      resourceType
    }
    class RoleAssignment {
      scope
    }
    User "1" --> "*" RoleAssignment
    RoleAssignment "*" --> "1" Role
    Role "*" --> "*" Permission : grants
    Role "*" --> "*" Role : inherits
```

A user holds role assignments, optionally limited to a scope such as a tenant or region. Each role grants a set of permissions and may inherit the permissions of junior roles. At check time the system expands the user's roles through the hierarchy, unions their permissions, and looks for the requested one. Every answer can be explained as a path: user, assignment, role, maybe inherited role, permission.

## Example

This TypeScript model supports role hierarchy, tenant-scoped assignments, static separation of duty, and explanations for audits. Permissions are typed string literals so a typo fails at compile time.

```typescript
type Permission =
  | "order:view"
  | "order:edit"
  | "refund:request"
  | "refund:approve"
  | "vendor:create"
  | "payment:approve"
  | "inventory:adjust";

interface RoleDefinition {
  name: string;
  permissions: readonly Permission[];
  inherits?: readonly string[];
}

interface RoleAssignment {
  userId: string;
  role: string;
  tenantId: string; // assignments are scoped to one tenant
}

export class AccessDeniedError extends Error {
  constructor(userId: string, permission: Permission, tenantId: string) {
    super(`User ${userId} lacks ${permission} in tenant ${tenantId}`);
    this.name = "AccessDeniedError";
  }
}

export class RoleCatalog {
  private readonly roles = new Map<string, RoleDefinition>();
  private readonly expanded = new Map<string, ReadonlySet<Permission>>();

  constructor(
    definitions: readonly RoleDefinition[],
    private readonly conflicts: readonly [string, string][] = [],
  ) {
    for (const def of definitions) this.roles.set(def.name, def);
    for (const def of definitions) this.expanded.set(def.name, this.expand(def.name, new Set()));
  }

  permissionsOf(role: string): ReadonlySet<Permission> {
    const perms = this.expanded.get(role);
    if (!perms) throw new Error(`Unknown role ${role}`);
    return perms;
  }

  checkSeparationOfDuty(roles: readonly string[]): void {
    for (const [a, b] of this.conflicts) {
      if (roles.includes(a) && roles.includes(b)) {
        throw new Error(`Roles ${a} and ${b} may not be held by the same user`);
      }
    }
  }

  private expand(role: string, visiting: Set<string>): Set<Permission> {
    if (visiting.has(role)) throw new Error(`Role hierarchy cycle at ${role}`);
    const def = this.roles.get(role);
    if (!def) throw new Error(`Unknown role ${role}`);
    visiting.add(role);
    const result = new Set<Permission>(def.permissions);
    for (const parent of def.inherits ?? []) {
      for (const p of this.expand(parent, visiting)) result.add(p);
    }
    visiting.delete(role);
    return result;
  }
}

export class RoleBasedAuthorizer {
  private readonly assignments: RoleAssignment[] = [];

  constructor(private readonly catalog: RoleCatalog) {}

  assign(assignment: RoleAssignment): void {
    const current = this.rolesOf(assignment.userId, assignment.tenantId);
    this.catalog.checkSeparationOfDuty([...current, assignment.role]);
    this.catalog.permissionsOf(assignment.role); // throws on unknown role
    this.assignments.push(assignment);
  }

  revoke(userId: string, role: string, tenantId: string): void {
    const i = this.assignments.findIndex(
      (a) => a.userId === userId && a.role === role && a.tenantId === tenantId,
    );
    if (i >= 0) this.assignments.splice(i, 1);
  }

  can(userId: string, permission: Permission, tenantId: string): boolean {
    return this.explain(userId, permission, tenantId) !== undefined;
  }

  demand(userId: string, permission: Permission, tenantId: string): void {
    if (!this.can(userId, permission, tenantId)) {
      throw new AccessDeniedError(userId, permission, tenantId);
    }
  }

  /** Returns the role that grants the permission, for audit logs. */
  explain(userId: string, permission: Permission, tenantId: string): string | undefined {
    return this.rolesOf(userId, tenantId).find((r) => this.catalog.permissionsOf(r).has(permission));
  }

  holdersOf(permission: Permission, tenantId: string): string[] {
    return [
      ...new Set(
        this.assignments
          .filter((a) => a.tenantId === tenantId && this.catalog.permissionsOf(a.role).has(permission))
          .map((a) => a.userId),
      ),
    ];
  }

  private rolesOf(userId: string, tenantId: string): string[] {
    return this.assignments.filter((a) => a.userId === userId && a.tenantId === tenantId).map((a) => a.role);
  }
}
```

Usage in the order service. The role definitions live in configuration reviewed like code, and the service checks permissions, never role names.

```typescript
const catalog = new RoleCatalog(
  [
    { name: "returns-agent", permissions: ["order:view", "refund:request"] },
    { name: "returns-lead", permissions: ["refund:approve"], inherits: ["returns-agent"] },
    { name: "purchasing-clerk", permissions: ["order:view", "vendor:create"] },
    { name: "accounts-payable", permissions: ["payment:approve"] },
  ],
  [["purchasing-clerk", "accounts-payable"]], // create vendor and pay vendor must be split
);

const authz = new RoleBasedAuthorizer(catalog);
authz.assign({ userId: "maria", role: "returns-lead", tenantId: "acme-wholesale" });
authz.assign({ userId: "dev", role: "purchasing-clerk", tenantId: "acme-wholesale" });

async function approveRefund(userId: string, tenantId: string, refundId: string): Promise<void> {
  authz.demand(userId, "refund:approve", tenantId);
  console.info(`refund ${refundId} approved by ${userId} via ${authz.explain(userId, "refund:approve", tenantId)}`);
  // ...mark the refund approved and publish an event
}

await approveRefund("maria", "acme-wholesale", "rf-1009"); // allowed via returns-lead
console.log(authz.holdersOf("refund:approve", "acme-wholesale")); // ["maria"]

try {
  authz.assign({ userId: "dev", role: "accounts-payable", tenantId: "acme-wholesale" });
} catch (e) {
  console.warn((e as Error).message); // separation of duty violation
}
```

Notice that `approveRefund` asks for `refund:approve`, not for `returns-lead`. Checking role names in code (`if (user.role === "admin")`) welds the organization chart into the source, and every reorganization becomes a deployment.

## When to use

- Access follows job function, and job functions are reasonably stable and few (tens, not thousands).
- Administrators who are not developers must grant and revoke access through a user interface.
- You must answer audit questions such as "who can approve payments, and why?" quickly.
- You need separation-of-duty constraints for compliance regimes such as SOX or PCI DSS.
- Your platform exposes access control to customers, who expect familiar role names (Viewer, Editor, Admin).

## When to not use

- Decisions depend on properties of the specific resource or the request: the record's classification, the amount, the time of day, the user's location. Use [Attribute-Based Access Control](../attribute-based-access-control/), possibly alongside roles.
- Access follows ownership and sharing between users, such as documents shared with a colleague or folders inherited by their contents. Use [Relationship-Based Access Control](../relationship-based-access-control/).
- You find yourself creating roles like `refund-approver-eu-under-5000`. That is role explosion, and it means attributes belong in the decision.
- A third-party app needs a subset of one user's rights. That is [Delegated Authorization](../delegated-authorization/), which narrows whatever model you use underneath.
- A tiny app with one administrator and everyone else equal. A single boolean is honest; a role framework is ceremony.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Matches how organizations describe responsibility | Cannot express conditions on the resource or context without extensions |
| Cheap, local, fast checks | Role explosion when roles are used to encode attributes |
| Easy auditing: permissions are reviewed per role, not per user | Roles drift from reality unless reviewed periodically |
| Joiners, movers, and leavers change a few assignments | Coarse: "editor" often grants more than any one task needs |
| Supports separation-of-duty constraints | Role names leaked into code turn reorganizations into deployments |
| Widely understood by administrators and auditors | Scoping (per tenant, per project) must be designed in from the start |

The central tension is between simplicity and precision. A handful of broad roles is easy to administer and audit, but grants more than each user needs. Making roles precise enough for least privilege multiplies them until administrators cannot tell `orders-editor-limited` from `orders-editor-restricted`, and the audit benefit disappears. Keep roles aligned with real job functions, scope assignments by tenant or project, and move genuinely contextual conditions into attributes rather than more roles.

## Implementation notes

- **Check permissions, not roles,** in application code. Roles are data; permissions are the contract between code and policy.
- **Scope assignments** to a tenant, project, or organization unit from day one. Retrofitting scope into a global role table is painful (see [Multitenancy](../multitenancy/)).
- **Review periodically.** Access recertification (managers confirming each report's roles every quarter) is the standard defense against privilege creep.
- **Log the path of each decision** (user, role, permission) into an [Audit Trail](../audit-trail/) so that "why was this allowed?" has an answer.
- **Fail closed.** Unknown roles, missing assignments, and errors loading the catalog must deny (see [Fail-Safe Defaults](../fail-safe-defaults/)).
- **Watch the hierarchy.** Deep inheritance chains make it hard to see what a role grants. Keep it shallow and compute expanded permission sets at load time, as the example does.
- **Test the policy as data:** for each role, assert the exact set of permissions it expands to, so a change to a parent role shows up in review.

## Known uses

- Kubernetes RBAC, with `Role`, `ClusterRole`, `RoleBinding`, and `ClusterRoleBinding` objects scoped to namespaces or the whole cluster.
- Azure RBAC, which assigns built-in or custom role definitions to principals at management group, subscription, resource group, or resource scope.
- PostgreSQL roles, which act as both users and groups and grant privileges on database objects.
- Most SaaS products (GitHub organizations, Atlassian products, Salesforce profiles and permission sets) expose role-based models to their administrators.

## Related patterns

- [Attribute-Based Access Control](../attribute-based-access-control/): decides on attributes of subject, resource, and environment; a role can be just one attribute among many.
- [Relationship-Based Access Control](../relationship-based-access-control/): decides on graph relationships such as "owner of" or "member of the group that can edit".
- [Policy Enforcement Point](../policy-enforcement-point/): where the RBAC check is applied on each request.
- [Principle of Least Privilege](../principle-of-least-privilege/): the goal RBAC serves, and the measure of whether roles are too broad.
- [Separation of Privilege](../separation-of-privilege/): the principle behind separation-of-duty constraints.
- [Multitenancy](../multitenancy/): tenant-scoped role assignments are the usual way RBAC meets multitenant systems.
- [Audit Trail](../audit-trail/): records who did what and through which role.

## References and further reading

- David F. Ferraiolo and D. Richard Kuhn, "Role-Based Access Controls", Proceedings of the 15th National Computer Security Conference, 1992.
- Ravi S. Sandhu, Edward J. Coyne, Hal L. Feinstein, and Charles E. Youman, "Role-Based Access Control Models", *IEEE Computer*, vol. 29, no. 2, 1996. <https://doi.org/10.1109/2.485845>
- Ravi Sandhu, David Ferraiolo, and Richard Kuhn, "The NIST Model for Role-Based Access Control: Towards a Unified Standard", Proceedings of the Fifth ACM Workshop on Role-Based Access Control, 2000.
- David F. Ferraiolo, D. Richard Kuhn, and Ramaswamy Chandramouli, *Role-Based Access Control*, 2nd edition, Artech House, 2007.
- NIST Computer Security Resource Center, "Role Based Access Control" project. <https://csrc.nist.gov/projects/role-based-access-control>
- Kubernetes documentation, "Using RBAC Authorization". <https://kubernetes.io/docs/reference/access-authn-authz/rbac/>
- Microsoft, "What is Azure role-based access control (Azure RBAC)?", Microsoft Learn. <https://learn.microsoft.com/en-us/azure/role-based-access-control/overview>
- OWASP, "Authorization Cheat Sheet", OWASP Cheat Sheet Series. <https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- Wikipedia, "Role-based access control". <https://en.wikipedia.org/wiki/Role-based_access_control>
