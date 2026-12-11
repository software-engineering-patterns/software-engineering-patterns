---
title: Relationship-Based Access Control
slug: relationship-based-access-control
category: security
kind: pattern
summary: Decide access by following relationships between users and objects in a graph, such as owner of, member of, or parent folder of.
aliases:
  - ReBAC
  - Zanzibar-style authorization
tags:
  - authorization
  - access-control
  - graph
  - collaboration
related:
  - role-based-access-control
  - attribute-based-access-control
  - policy-enforcement-point
  - capability-based-security
  - multitenancy
  - materialized-view
  - principle-of-least-privilege
---

# Relationship-Based Access Control

## Summary

Relationship-based access control (ReBAC) stores facts of the form "subject has relation to object" (Alice is an editor of the Q3 plan, the Q3 plan is in the Finance folder, Bob is a member of the Finance team) and decides a request by asking whether a path of relationships connects the user to the resource. Rules about how relations imply each other ("editors are also viewers", "viewers of a folder are viewers of its documents") are declared once in a schema. Google's Zanzibar system made the model mainstream for large collaborative products.

## Also known as

ReBAC, Zanzibar-style authorization, fine-grained authorization (a broad marketing term that also covers ABAC). Carrie Gates proposed the term "relationship-based access control" in 2007 for social networks, where access follows friendship and similar ties.

## Intent

Represent permissions the way collaborative software actually grants them, through ownership, sharing, group membership, and containment, so that a single, consistent service can answer "can this user do this to this object?" for billions of objects.

## Problem

You are building a document collaboration product. The rules that users expect:

- The creator of a document owns it. Owners can edit and share.
- Anyone a document is shared with as an editor can edit; as a viewer can view.
- Documents live in folders. Anyone who can view a folder can view everything inside it, at any depth.
- Documents can be shared with a team. Teams contain users and other teams.
- Organization admins can view everything in their organization.

You try [Role-Based Access Control](../role-based-access-control/): roles are global ("editor") but these permissions are per object. Per-object roles quickly mean a role for every document. You try access control lists on each document: then moving a folder means rewriting the ACLs of ten thousand descendants, and adding Bob to the Finance team means updating every document shared with Finance. You try [Attribute-Based Access Control](../attribute-based-access-control/): a policy like "user is in any team that is in the share list of any ancestor folder" turns into recursive queries buried in application code, duplicated across the web app, the search indexer, and the mobile API, each with slightly different bugs.

The permissions are a graph. You need a model that stores the graph and answers reachability questions about it.

## Context and forces

- **Permissions attach to individual objects,** and there may be billions of them.
- **Inheritance through containment.** Folders, projects, and organizations pass permissions down to what they contain.
- **Groups nest.** Teams contain teams, and sharing with a team must follow membership changes immediately.
- **Many services need the same answer.** The editor, the search index, notifications, exports, and the public API all need consistent decisions.
- **Latency.** A page may need dozens of checks; each must take milliseconds.
- **Consistency.** If Alice removes Bob from a document and then adds a confidential paragraph, Bob must not see the paragraph. The Zanzibar paper calls this the "new enemy" problem.
- **Listing.** Users want "all documents shared with me", which is the reverse direction of a check.

## Solution

Model authorization data as **relationship tuples**, `object#relation@subject`, where the subject is either a user or a **userset** such as `team:finance#member` (all members of the Finance team). Declare a **schema** (namespace configuration) that says, for each object type, which relations exist and how permissions are computed from them:

- **Direct relations**: `doc:q3-plan#editor@user:alice`.
- **Computed relations**: `viewer` includes everyone who is an `editor`.
- **Tuple-to-userset (inheritance)**: `viewer` of a document includes the `viewer`s of its `parent` folder.
- **Set operations**: union, and in some systems intersection and exclusion ("viewers except blocked users").

A **check** is a [graph traversal](https://en.wikipedia.org/wiki/Graph_traversal): does any path lead from the resource and permission to the user? A **list** or **expand** query walks the graph in the other direction.

The participants are:

- **Tuple store**: persists relationship tuples, with versioning or timestamps for consistency.
- **Schema**: the rules that turn relations into permissions.
- **Check engine**: evaluates the schema over the tuples, with caching and depth limits.
- **Writers**: application code that records relationships when users share, move, join, or leave.
- **[Policy Enforcement Point](../policy-enforcement-point/)**: calls check before each operation.

## Structure

```mermaid
flowchart LR
    alice((user:alice)) -- member --> fin[team:finance]
    bob((user:bob)) -- editor --> doc[doc:q3-plan]
    fin -- "viewer (via team:finance#member)" --> folder[folder:finance]
    folder -- parent --> doc
    carol((user:carol)) -- owner --> doc
    doc -. "viewer = owner ∪ editor ∪ direct viewer ∪ parent#viewer" .-> rule[schema]
```

To check whether Alice can view the Q3 plan, the engine applies the schema for `doc#viewer`: it looks for Alice as an owner, an editor, or a direct viewer of the document, then follows `parent` to the Finance folder and checks `folder#viewer`. That relation includes the userset `team:finance#member`, and Alice is a member. A path exists, so the answer is yes. Removing Alice from the team breaks the path, and every document reached through it becomes invisible to her at once.

## Example

This TypeScript sketch implements a small Zanzibar-style engine: tuples, a schema with computed and inherited relations, and a check with cycle protection and a depth limit. A production system adds persistence, indexes, caching, and consistency tokens.

```typescript
type ObjectRef = `${string}:${string}`;      // "doc:q3-plan"
type SubjectRef = ObjectRef | `${ObjectRef}#${string}`; // "user:alice" or "team:finance#member"

interface Tuple {
  object: ObjectRef;
  relation: string;
  subject: SubjectRef;
}

type Rewrite =
  | { kind: "this" }                                  // direct tuples on this relation
  | { kind: "computed"; relation: string }            // another relation on the same object
  | { kind: "tupleToUserset"; via: string; relation: string }; // follow "via", check relation there

type Schema = Record<string, Record<string, readonly Rewrite[]>>; // type -> relation -> union of rewrites

export class RelationshipStore {
  private readonly byObjectRelation = new Map<string, Set<SubjectRef>>();

  write(tuple: Tuple): void {
    const key = `${tuple.object}#${tuple.relation}`;
    const set = this.byObjectRelation.get(key) ?? new Set<SubjectRef>();
    set.add(tuple.subject);
    this.byObjectRelation.set(key, set);
  }

  delete(tuple: Tuple): void {
    this.byObjectRelation.get(`${tuple.object}#${tuple.relation}`)?.delete(tuple.subject);
  }

  subjects(object: ObjectRef, relation: string): ReadonlySet<SubjectRef> {
    return this.byObjectRelation.get(`${object}#${relation}`) ?? new Set();
  }
}

export class PermissionChecker {
  constructor(
    private readonly schema: Schema,
    private readonly store: RelationshipStore,
    private readonly maxDepth = 25,
  ) {}

  check(object: ObjectRef, relation: string, user: ObjectRef): boolean {
    return this.visit(object, relation, user, 0, new Set());
  }

  private visit(object: ObjectRef, relation: string, user: ObjectRef, depth: number, seen: Set<string>): boolean {
    if (depth > this.maxDepth) throw new Error(`Relationship graph too deep at ${object}#${relation}`);
    const key = `${object}#${relation}`;
    if (seen.has(key)) return false; // cycle: this branch adds nothing new
    seen.add(key);

    const type = object.slice(0, object.indexOf(":"));
    const rewrites = this.schema[type]?.[relation];
    if (!rewrites) throw new Error(`Unknown relation ${type}#${relation}`);

    for (const rewrite of rewrites) {
      switch (rewrite.kind) {
        case "this":
          for (const subject of this.store.subjects(object, relation)) {
            if (subject === user) return true;
            if (subject.includes("#")) {
              const [setObject, setRelation] = subject.split("#") as [ObjectRef, string];
              if (this.visit(setObject, setRelation, user, depth + 1, seen)) return true;
            }
          }
          break;
        case "computed":
          if (this.visit(object, rewrite.relation, user, depth + 1, seen)) return true;
          break;
        case "tupleToUserset":
          for (const linked of this.store.subjects(object, rewrite.via)) {
            if (this.visit(linked as ObjectRef, rewrite.relation, user, depth + 1, seen)) return true;
          }
          break;
      }
    }
    return false;
  }
}
```

The schema and the usage for the document product:

```typescript
const schema: Schema = {
  user: {},
  team: { member: [{ kind: "this" }] },
  org: { admin: [{ kind: "this" }] },
  folder: {
    org: [{ kind: "this" }],
    parent: [{ kind: "this" }],
    editor: [{ kind: "this" }, { kind: "tupleToUserset", via: "parent", relation: "editor" }],
    viewer: [
      { kind: "this" },
      { kind: "computed", relation: "editor" },
      { kind: "tupleToUserset", via: "parent", relation: "viewer" },
      { kind: "tupleToUserset", via: "org", relation: "admin" },
    ],
  },
  doc: {
    parent: [{ kind: "this" }],
    owner: [{ kind: "this" }],
    editor: [
      { kind: "this" },
      { kind: "computed", relation: "owner" },
      { kind: "tupleToUserset", via: "parent", relation: "editor" },
    ],
    viewer: [
      { kind: "this" },
      { kind: "computed", relation: "editor" },
      { kind: "tupleToUserset", via: "parent", relation: "viewer" },
    ],
  },
};

const store = new RelationshipStore();
const authz = new PermissionChecker(schema, store);

// Written by application code when users create, share, move, and join.
store.write({ object: "team:finance", relation: "member", subject: "user:alice" });
store.write({ object: "folder:finance", relation: "viewer", subject: "team:finance#member" });
store.write({ object: "folder:finance", relation: "org", subject: "org:acme" });
store.write({ object: "doc:q3-plan", relation: "parent", subject: "folder:finance" });
store.write({ object: "doc:q3-plan", relation: "owner", subject: "user:carol" });
store.write({ object: "doc:q3-plan", relation: "editor", subject: "user:bob" });
store.write({ object: "org:acme", relation: "admin", subject: "user:dana" });

console.log(authz.check("doc:q3-plan", "viewer", "user:alice")); // true, via team and folder
console.log(authz.check("doc:q3-plan", "editor", "user:alice")); // false
console.log(authz.check("doc:q3-plan", "viewer", "user:dana"));  // true, org admin via folder
console.log(authz.check("doc:q3-plan", "editor", "user:carol")); // true, owner implies editor

store.delete({ object: "team:finance", relation: "member", subject: "user:alice" });
console.log(authz.check("doc:q3-plan", "viewer", "user:alice")); // false
```

The application never contains a rule like "viewers of a folder can view its documents". It writes facts as they happen and asks questions. Moving a document is one tuple change (its `parent`), however many people that move affects.

## When to use

- Users share individual objects with other users, teams, or links, as in document editors, file storage, code hosting, and project tools.
- Permissions inherit through containment hierarchies such as organization, project, folder, and file.
- Groups nest and change often, and access must follow membership changes immediately.
- Many services must give the same answer, so you want one authorization service with one schema.
- You need both "can user U access object O?" and "which objects can U access?" from the same data.

## When to not use

- Access follows a few job functions with no per-object sharing. [Role-Based Access Control](../role-based-access-control/) is simpler.
- Decisions depend mainly on resource properties and context (amount, classification, time, device). [Attribute-Based Access Control](../attribute-based-access-control/) expresses that directly; many ReBAC systems add attribute conditions for the remainder.
- You cannot keep the tuple store in sync with the source of truth. A stale relationship graph grants access that the product believes was revoked.
- A small app where "owner or shared-with" is one indexed SQL join. A full authorization service is a lot of infrastructure for that.
- The resource should carry its own authority, as with a link anyone can open. That is closer to [Capability-Based Security](../capability-based-security/) or a [Valet Key](../valet-key/).

## Trade-offs

| Pros | Cons |
| --- | --- |
| Models sharing, groups, and containment naturally | Requires a dedicated, highly available service and data store |
| One consistent answer across all services | Tuples duplicate facts from the application database; dual writes can drift |
| Membership and hierarchy changes take effect immediately | Deep or wide graphs make checks expensive without careful caching |
| Supports both checks and reverse listing | Consistency (the "new enemy" problem) needs snapshot tokens or similar machinery |
| Schema is small and reviewable | Contextual conditions (time, amount) fit poorly without extensions |

The central tension is between centralization and locality. A central relationship service gives every product surface the same answer and makes revocation immediate, but it becomes a dependency on the critical path of every request, and its data must stay synchronized with the application's own records. Zanzibar resolves this with global replication, aggressive caching, and consistency tokens (called zookies) that let a client ask for an answer at least as fresh as a given write. Smaller systems usually accept bounded staleness for reads and demand fresh checks only after permission-changing writes.

## Implementation notes

- **Keep the schema small.** A few relation types per object type, with permissions computed from them, are easier to reason about than dozens of direct relations.
- **Write tuples in the same transaction as the domain change** when the store lives in your database, or use an outbox when it is a separate service, so sharing and permissions do not drift.
- **Plan for the new enemy problem.** After revoking access, any read that follows must use a snapshot at least as new as the revocation.
- **Bound the search.** Enforce a maximum depth and detect cycles, as the example does, and alert on schemas that produce deep paths.
- **Precompute where it pays.** Zanzibar's Leopard index flattens deeply nested group membership; a [Materialized View](../materialized-view/) of "documents visible to user" serves listing pages.
- **Filter search results after retrieval or with pre-computed ACL fields.** Asking the authorization service for each of 10,000 search hits is too slow; post-filter a page at a time or index visibility.
- **Scope by tenant.** Prefix object identifiers with the tenant, or run separate stores, so a schema bug cannot connect two customers (see [Multitenancy](../multitenancy/)).

## Known uses

- Google Zanzibar serves authorization for Google Drive, YouTube, Calendar, Cloud, and Maps, as described in its 2019 USENIX ATC paper.
- OpenFGA, a Cloud Native Computing Foundation project started at Auth0, implements a Zanzibar-inspired model.
- SpiceDB from AuthZed is an open-source Zanzibar-inspired database with a schema language and consistency tokens.
- Ory Keto implements Zanzibar-style relation tuples.
- Social networks apply relationship rules such as "friends of friends may see this post", the setting in which the term was first proposed.

## Related patterns

- [Role-Based Access Control](../role-based-access-control/): ReBAC can express RBAC (a role is a relation to an organization object) but adds per-object relations and inheritance.
- [Attribute-Based Access Control](../attribute-based-access-control/): decides on attribute predicates rather than graph paths; hybrids add attribute conditions to relations.
- [Policy Enforcement Point](../policy-enforcement-point/): where applications call the check API.
- [Capability-Based Security](../capability-based-security/): authority travels with a reference instead of being looked up in a central graph.
- [Materialized View](../materialized-view/): precomputed reverse indexes for listing what a user can see.
- [Multitenancy](../multitenancy/): tenant isolation must be designed into object identifiers and schemas.
- [Principle of Least Privilege](../principle-of-least-privilege/): per-object sharing lets users grant exactly the access a collaborator needs.

## References and further reading

- Ruoming Pang, Ramón Cáceres, Mike Burrows, and others, "Zanzibar: Google's Consistent, Global Authorization System", 2019 USENIX Annual Technical Conference. <https://www.usenix.org/conference/atc19/presentation/pang>
- Carrie E. Gates, "Access Control Requirements for Web 2.0 Security and Privacy", IEEE Web 2.0 Privacy and Security Workshop, 2007.
- Philip W. L. Fong, "Relationship-Based Access Control: Protection Model and Policy Language", Proceedings of the First ACM Conference on Data and Application Security and Privacy (CODASPY), 2011.
- OpenFGA documentation. <https://openfga.dev/>
- AuthZed, SpiceDB documentation. <https://authzed.com/docs>
- OWASP, "Authorization Cheat Sheet", OWASP Cheat Sheet Series. <https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html>
- Wikipedia, "Relationship-based access control". <https://en.wikipedia.org/wiki/Relationship-based_access_control>
