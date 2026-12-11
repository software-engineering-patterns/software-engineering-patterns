---
title: Optimistic Offline Lock
slug: optimistic-offline-lock
category: enterprise-application
kind: pattern
summary: Detect conflicting edits in a long-running business transaction by checking, at commit time, that the data has not changed since you read it, and roll back if it has.
aliases:
  - Optimistic Locking
  - Optimistic Concurrency
  - Version Check
tags:
  - concurrency
  - transactions
  - persistence
  - locking
related:
  - pessimistic-offline-lock
  - coarse-grained-lock
  - implicit-lock
  - unit-of-work
  - conditional-request
  - data-mapper
  - layer-supertype
  - record-set
---

# Optimistic Offline Lock

## Summary

An Optimistic Offline Lock lets many users read and edit the same data at once, and catches conflicts only when someone tries to save. Each record carries a version number. When a session commits, it updates the record only if the version is still the one it originally read; if another session got there first, the update matches nothing and the session's changes are rejected. It is the default way to stop lost updates in web applications, where a business transaction spans several requests and no database transaction can stay open across them.

## Also known as

Optimistic locking, optimistic concurrency, version check. At the HTTP level the same idea appears as conditional requests with `ETag` and `If-Match`.

## Intent

Prevent conflicts between concurrent business transactions that span multiple system transactions, by validating at commit that no other session has changed the data, while allowing everyone to read and edit freely in the meantime.

## Problem

Two support agents open the same customer record in an admin tool at 10:00. Alice updates the shipping address because the customer moved. Bob, working from an older ticket, fixes a typo in the customer's name. Alice saves at 10:03. Bob saves at 10:05, and because his form still holds the old address, his save writes the old address back. Alice's change is gone, nobody gets an error, and next week's shipment goes to the wrong city.

This is the [lost update](https://en.wikipedia.org/wiki/Write%E2%80%93write_conflict) problem, and database transactions do not prevent it here. Each save runs in its own short transaction, which is correct and isolated on its own terms. The trouble is the business transaction: "load the customer, let a human think for a few minutes, save". It spans two HTTP requests and two separate database transactions, with nothing tying them together. Holding a database transaction (and its locks) open while a human edits a form would exhaust connections and block other users, so that is not an option.

What you need is a way to tell, at the moment Bob saves, that the record he is about to overwrite is not the record he was looking at.

## Context and forces

- **Business transactions outlive system transactions.** A user's edit spans requests, minutes, sometimes hours; database transactions must stay short.
- **Conflicts are usually rare.** Most records are edited by one person at a time, so paying for locks on every edit is wasteful.
- **Lost updates are unacceptable.** Silently discarding a colleague's change is worse than any error message.
- **Liveness matters.** Users should not be blocked by a lock someone else forgot to release.
- **Late failure is costly.** If a conflict is detected only at save time, the user may lose work they spent a long time on.
- **Consistent reads matter too.** A decision based on several records can be wrong if one of them changed underneath, even if you never write it.

## Solution

Give every lockable record a version (an integer counter is the most robust choice; a last-modified timestamp or a hash of the contents also work). When a session loads a record, it remembers the version it saw. When it saves, it runs the update inside a short database transaction with the version in the `WHERE` clause and increments it in the `SET` clause:

```sql
UPDATE customers SET name = $1, address = $2, version = version + 1
 WHERE id = $3 AND version = $4
```

If the row count is 1, nobody else changed the record and the save succeeds. If it is 0, either another session changed it or it was deleted, and this business transaction must fail: roll back the system transaction and tell the user. Deletes use the same check.

The version must travel with the session between requests. Put it in a hidden form field, a field of the API resource, or an `ETag` header (see [Conditional Request](../conditional-request/)), or keep it in server-side session state.

For inconsistent reads, check the versions of records you read but did not change. Fowler's PoEAA suggests either including them in the update set (incrementing their version, which is heavy-handed) or re-reading their versions in the commit transaction under an isolation level that guarantees they stay put until commit.

Participants:

- **Versioned record**: a row with a version column.
- **Session**: the business transaction that remembers the version it read.
- **Mapper or repository**: issues version-checked updates and deletes and reports conflicts.
- **Conflict handler**: the application code that turns a failed check into a useful response (reload, merge, retry).

## Structure

```mermaid
sequenceDiagram
    participant A as Alice
    participant B as Bob
    participant S as Customer service
    participant DB as Database
    A->>S: GET /customers/42
    S->>DB: SELECT ... (version 7)
    S-->>A: customer, ETag "7"
    B->>S: GET /customers/42
    S-->>B: customer, ETag "7"
    A->>S: PUT /customers/42, If-Match "7"
    S->>DB: UPDATE ... WHERE id=42 AND version=7
    DB-->>S: 1 row (now version 8)
    S-->>A: 200 OK, ETag "8"
    B->>S: PUT /customers/42, If-Match "7"
    S->>DB: UPDATE ... WHERE id=42 AND version=7
    DB-->>S: 0 rows
    S-->>B: 412 Precondition Failed
```

Both users read version 7. Alice's update bumps it to 8, so Bob's update finds no row with version 7 and fails. Bob's client reloads, shows him the current data, and lets him reapply his typo fix on top of Alice's new address.

## Example

A customer API that exposes the version as an `ETag`, requires `If-Match` on updates, and enforces the check in the repository. It uses the standard Fetch API `Request` and `Response` types, so it runs on Node.js 18+, Deno, Bun, or any edge runtime.

```typescript
// customer-repository.ts
export interface Db {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  shippingAddress: string;
  version: number;
}

export class ConcurrencyConflict extends Error {
  constructor(readonly entity: string, readonly id: string, readonly expectedVersion: number) {
    super(`${entity} ${id} was modified by another session (expected version ${expectedVersion})`);
  }
}

export class CustomerRepository {
  constructor(private readonly db: Db) {}

  async find(id: string): Promise<Customer | undefined> {
    const { rows } = await this.db.query<Customer>(
      `SELECT id, name, email, shipping_address AS "shippingAddress", version
         FROM customers WHERE id = $1`,
      [id],
    );
    return rows[0];
  }

  /** Saves the customer if, and only if, nobody changed it since `expectedVersion`. */
  async update(customer: Omit<Customer, "version">, expectedVersion: number): Promise<number> {
    const res = await this.db.query<{ version: number }>(
      `UPDATE customers
          SET name = $1, email = $2, shipping_address = $3, version = version + 1, updated_at = now()
        WHERE id = $4 AND version = $5
      RETURNING version`,
      [customer.name, customer.email, customer.shippingAddress, customer.id, expectedVersion],
    );
    if (res.rowCount !== 1) throw new ConcurrencyConflict("customer", customer.id, expectedVersion);
    return res.rows[0]!.version;
  }

  async remove(id: string, expectedVersion: number): Promise<void> {
    const res = await this.db.query("DELETE FROM customers WHERE id = $1 AND version = $2", [id, expectedVersion]);
    if (res.rowCount !== 1) throw new ConcurrencyConflict("customer", id, expectedVersion);
  }
}
```

The HTTP layer carries the version between requests:

```typescript
// customer-routes.ts
import { ConcurrencyConflict, CustomerRepository } from "./customer-repository.js";

const etag = (version: number) => `"${version}"`;
const parseEtag = (header: string | null): number | undefined => {
  const match = header?.match(/^"(\d+)"$/);
  return match ? Number(match[1]) : undefined;
};

export function customerRoutes(repo: CustomerRepository) {
  return {
    async get(id: string): Promise<Response> {
      const customer = await repo.find(id);
      if (!customer) return new Response(null, { status: 404 });
      const { version, ...body } = customer;
      return Response.json(body, { headers: { ETag: etag(version) } });
    },

    async put(id: string, req: Request): Promise<Response> {
      const expected = parseEtag(req.headers.get("If-Match"));
      if (expected === undefined) {
        // RFC 6585: require a precondition so clients cannot skip the check
        return new Response("If-Match header required", { status: 428 });
      }
      const input = (await req.json()) as { name: string; email: string; shippingAddress: string };
      try {
        const newVersion = await repo.update({ id, ...input }, expected);
        return new Response(null, { status: 204, headers: { ETag: etag(newVersion) } });
      } catch (err) {
        if (err instanceof ConcurrencyConflict) {
          const current = await repo.find(id);
          if (!current) return new Response(null, { status: 404 });
          const { version, ...body } = current;
          // Give the client the current state so it can show a merge view.
          return Response.json({ error: "conflict", current: body }, { status: 412, headers: { ETag: etag(version) } });
        }
        throw err;
      }
    },
  };
}
```

A client that handles the conflict by reapplying only the fields the user actually touched:

```typescript
// admin-client.ts
type Editable = { name: string; email: string; shippingAddress: string };

export async function saveCustomerEdits(
  baseUrl: string,
  id: string,
  original: Editable,
  edited: Editable,
  etag: string,
): Promise<"saved" | "needs-review"> {
  const changed = (Object.keys(edited) as (keyof Editable)[]).filter((k) => edited[k] !== original[k]);

  const put = (body: Editable, tag: string) =>
    fetch(`${baseUrl}/customers/${id}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "If-Match": tag },
      body: JSON.stringify(body),
    });

  const first = await put(edited, etag);
  if (first.ok) return "saved";
  if (first.status !== 412) throw new Error(`save failed: ${first.status}`);

  const { current } = (await first.json()) as { current: Editable };
  const theirChanges = (Object.keys(current) as (keyof Editable)[]).filter((k) => current[k] !== original[k]);
  if (changed.some((k) => theirChanges.includes(k))) return "needs-review"; // same field edited twice

  const merged = { ...current };
  for (const k of changed) merged[k] = edited[k];
  const second = await put(merged, first.headers.get("ETag")!);
  return second.ok ? "saved" : "needs-review";
}
```

In the support-agent story, Bob's save fails with 412, his client sees that Alice changed only `shippingAddress` while he changed only `name`, and it resubmits his name fix on top of her address. If both had edited the address, the client would ask Bob to review.

## When to use

- Business transactions span several requests or user think time, and conflicts between sessions are uncommon.
- You need to prevent lost updates without holding locks between requests.
- The data is edited through stateless APIs, where an `ETag` or a version field fits naturally.
- Conflicts can be resolved cheaply: by reloading, merging, or retrying automatically.
- You want a lock that cannot be left dangling by a crashed client or an abandoned browser tab.

## When to not use

- Conflicts are frequent and the work lost on a failed commit is expensive (a long underwriting form, a complex schedule). Use [Pessimistic Offline Lock](../pessimistic-offline-lock/) so users find out before they start.
- The whole change happens inside one short database transaction. Database isolation and row locks already handle it.
- The operation is a commutative update, such as incrementing a counter or appending to a log. An atomic `UPDATE ... SET stock = stock - 1` avoids conflicts altogether.
- Several records must be checked together as one unit; per-record versions get fiddly. Add a [Coarse-Grained Lock](../coarse-grained-lock/) on the group.
- You cannot change the schema or the API to carry a version, and no field reliably changes with every update.

## Trade-offs

| Pros | Cons |
| --- | --- |
| No locks held between requests; everyone can read and edit. | Conflicts are detected late, possibly after a lot of user work. |
| Cannot deadlock or leave stale locks behind. | Every update and delete must include the version check, or the protection has holes. |
| Cheap: one extra column and a `WHERE` clause. | Inconsistent reads need extra effort to detect. |
| Fits stateless HTTP well via `ETag` and `If-Match`. | Under heavy contention, users repeatedly fail and retry. |
| Scales with readers and with clusters of application servers. | Conflict resolution UX (merge, reload) has to be designed. |

The central tension is between liveness and the cost of failure. Optimistic locking keeps the system fully available and never makes anyone wait, at the price of telling someone, after the fact, that their work cannot be saved as is. When conflicts are rare and cheap to resolve, that bargain is excellent, which is why it is the default in most frameworks. When they are common or painful, failing late becomes a usability problem, and pessimistic locking's earlier, blunter "someone else is editing this" becomes the kinder answer.

## Implementation notes

- **Prefer integer versions.** Timestamps can collide at coarse clock resolution and depend on clocks agreeing across servers. A counter is exact.
- **Check deletes too.** A delete without a version check can remove a record someone just updated.
- **Make the check impossible to forget.** Put it in a [Layer Supertype](../layer-supertype/) for mappers, or let the framework do it as an [Implicit Lock](../implicit-lock/). Hand-written updates in scattered places are where lost updates come back.
- **Keep the version with the data the user saw.** Never re-read the version at save time; that defeats the whole check.
- **Record who changed it.** Storing `modified_by` and `modified_at` lets the conflict message say "Alice changed this at 10:03", which users find much easier to act on.
- **Inconsistent reads.** If a decision depends on records you only read (a price list used to quote an order), re-check their versions in the commit transaction, or give the group one shared version with a [Coarse-Grained Lock](../coarse-grained-lock/).
- **Use the Unit of Work.** A [Unit of Work](../unit-of-work/) can run every version check at commit and fail the whole business transaction atomically if any one fails.
- **Testing.** Write a test that loads the same record twice, saves the first copy, and asserts that saving the second raises a conflict. It is the cheapest test you will ever write that catches a real data-loss bug.

## Known uses

- Jakarta Persistence (JPA) and Hibernate: an `@Version` attribute makes every update and delete version-checked and raises `OptimisticLockException` on conflict.
- Entity Framework Core: concurrency tokens and row versions throw `DbUpdateConcurrencyException` when an update affects no rows.
- Ruby on Rails: a `lock_version` column turns on optimistic locking, raising `ActiveRecord::StaleObjectError`.
- Kubernetes: every object has a `resourceVersion`, and updates with a stale one are rejected with a conflict.
- Azure Cosmos DB and many HTTP APIs: `ETag` with `If-Match` for conditional writes.
- Amazon DynamoDB: conditional writes, and the `@DynamoDBVersionAttribute` annotation in the Java mapper.

## Related patterns

- [Pessimistic Offline Lock](../pessimistic-offline-lock/): prevents conflicts up front instead of detecting them at commit; use it where conflicts are frequent or costly.
- [Coarse-Grained Lock](../coarse-grained-lock/): one shared version for a group of related objects, so checking the group is one check.
- [Implicit Lock](../implicit-lock/): lets the framework apply version checks automatically so developers cannot forget.
- [Unit of Work](../unit-of-work/): the natural place to run every version check at commit.
- [Conditional Request](../conditional-request/): the HTTP form of the same check, using `ETag` and `If-Match`.
- [Data Mapper](../data-mapper/): where version-checked SQL usually lives.
- [Layer Supertype](../layer-supertype/): a common base for the version field and the check.
- [Record Set](../record-set/): keeps original values, which can drive version checks on save.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. Chapter 5, "Concurrency", and chapter 16, "Offline Concurrency Patterns", where David Rice and Fowler describe Optimistic Offline Lock. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Optimistic Offline Lock", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/optimisticOfflineLock.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly Media, 2017. Chapter 7 discusses lost updates and compare-and-set.
- R. Fielding, M. Nottingham, and J. Reschke (editors), RFC 9110, "HTTP Semantics", 2022, section 13, "Conditional Requests". <https://www.rfc-editor.org/rfc/rfc9110#name-conditional-requests>
- M. Nottingham and R. Fielding, RFC 6585, "Additional HTTP Status Codes", 2012, which defines 428 Precondition Required. <https://www.rfc-editor.org/rfc/rfc6585>
- Microsoft, "Handling Concurrency Conflicts", Entity Framework Core documentation. <https://learn.microsoft.com/en-us/ef/core/saving/concurrency>
- Ruby on Rails API, "ActiveRecord::Locking::Optimistic". <https://api.rubyonrails.org/classes/ActiveRecord/Locking/Optimistic.html>
- Kubernetes documentation, "Kubernetes API Concepts", on resource versions and conflicts. <https://kubernetes.io/docs/reference/using-api/api-concepts/>
- H. T. Kung and John T. Robinson, "On Optimistic Methods for Concurrency Control", *ACM Transactions on Database Systems* 6(2), 1981. The origin of optimistic concurrency control.
- Wikipedia, "Optimistic concurrency control". <https://en.wikipedia.org/wiki/Optimistic_concurrency_control>
