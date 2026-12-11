---
title: Row Data Gateway
slug: row-data-gateway
category: enterprise-application
kind: pattern
summary: Represent each database row as an object whose fields mirror the columns and which knows how to insert, update, and delete itself, with finders on a separate class.
aliases: []
tags:
  - poeaa
  - data-source
  - persistence
  - sql
related:
  - table-data-gateway
  - active-record
  - data-mapper
  - transaction-script
  - identity-map
  - gateway
  - domain-model
---

# Row Data Gateway

## Summary

A row data gateway is an object that stands for exactly one [row](https://en.wikipedia.org/wiki/Row_%28database%29) of a database table. Its fields mirror the row's columns, and it has methods to `insert`, `update`, and `delete` itself. Finding rows is the job of a separate finder class that returns gateway objects. The gateway holds no business logic: it is a typed, object-shaped handle on a record, so the code above it can work with `member.email` instead of `row["email"]` and never write SQL.

## Intent

Give each record an object interface that hides SQL and column mapping, so procedural code can load, modify, and save individual rows naturally, while keeping data access separate from business logic.

## Problem

You are maintaining a membership system for a chain of gyms, written as [transaction scripts](../transaction-script/). Most operations work on one record at a time: freeze a membership, change a member's home club, renew a contract, update an email address. Each script fetches a row with inline SQL, pokes at fields in an untyped result, and writes an `UPDATE` statement listing the columns it remembered to include.

The cost shows up in small, irritating bugs. One script updates `home_club_id` but its `UPDATE` silently resets `frozen_until` because it rewrites every column from a stale read. Another reads `row.homeClubId` when the driver returns `home_club_id`, and the value is `undefined` until a customer complains. Every script repeats the same column lists. A [Table Data Gateway](../table-data-gateway/) would centralize the SQL, but the scripts think in terms of "this member", and passing a bag of fields to `updateMember(id, fields)` does not feel much better than the SQL it replaced.

You want an object per record that you can load, change, and save, without the commitment of a full [Domain Model](../domain-model/).

## Context and forces

- **Operations are per record.** Most logic loads one row, changes a few fields, and saves it.
- **Typing and naming matter.** Code should see well-named, typed fields, with column translation done once.
- **SQL should be isolated.** Scripts should not build `INSERT` and `UPDATE` statements.
- **Business logic should stay out of data access.** Mixing rules into the persistence object makes it harder to test and to change either side.
- **The schema drives the shape.** The object mirrors the table one to one; there is no separate domain structure to map to.
- **Duplicate loading is a risk.** Two gateways for the same row in the same request can overwrite each other's changes.

## Solution

Create a gateway class per table whose instances each represent one row. Each instance has one field per column, already converted to application types (dates, numbers, booleans), plus `insert()`, `update()`, and `delete()`. Put the queries that locate rows in a separate finder class with methods like `findById` and `findByClub`, each returning gateway instances. Business rules live in the callers: transaction scripts or a thin [Service Layer](../service-layer/).

The participants are:

- **Row data gateway**: `MembershipGateway`, one instance per row, holding the column values and persisting itself.
- **Finder**: `MembershipFinder`, stateless, holding the `SELECT` statements and building gateways from result rows.
- **Database connection**: injected so callers control transactions.
- **Callers**: transaction scripts that load gateways, apply rules, and call `update()`.

Fowler separates finders from the gateway so that finders can be swapped for in-memory versions in tests, and because static finder methods on the gateway class make substitution awkward.

How it differs from close neighbors:

- [Table Data Gateway](../table-data-gateway/): one object per table, returning plain data; row data gateway gives you one object per row.
- [Active Record](../active-record/): also one object per row, but with business logic on it. The moment you add `canFreeze()` to `MembershipGateway`, it has become an active record.
- [Data Mapper](../data-mapper/): moves data between independent domain objects and the database; a row data gateway is the database shape itself.

## Structure

```mermaid
classDiagram
    class MembershipFinder {
      +findById(id) MembershipGateway
      +findByMember(memberId) MembershipGateway[]
    }
    class MembershipGateway {
      +id
      +memberId
      +homeClubId
      +plan
      +status
      +frozenUntil
      +insert()
      +update()
      +delete()
    }
    class FreezeMembershipScript
    FreezeMembershipScript --> MembershipFinder : finds
    FreezeMembershipScript --> MembershipGateway : changes, saves
    MembershipFinder ..> MembershipGateway : creates
    MembershipGateway --> Database
    MembershipFinder --> Database
```

The script asks the finder for a gateway, reads and changes its fields according to business rules the script owns, and calls `update()`. Only the finder and the gateway know table and column names.

## Example

```typescript
export interface SqlClient {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}

type MembershipStatus = "active" | "frozen" | "canceled";

interface MembershipRecord {
  id: string;
  member_id: string;
  home_club_id: string;
  plan: string;
  status: MembershipStatus;
  frozen_until: Date | null;
  version: number;
}

export class StaleRowError extends Error {}

export class MembershipGateway {
  id: string;
  memberId: string;
  homeClubId: string;
  plan: string;
  status: MembershipStatus;
  frozenUntil: Date | null;
  private version: number;

  constructor(private readonly db: SqlClient, record: MembershipRecord) {
    this.id = record.id;
    this.memberId = record.member_id;
    this.homeClubId = record.home_club_id;
    this.plan = record.plan;
    this.status = record.status;
    this.frozenUntil = record.frozen_until;
    this.version = record.version;
  }

  async insert(): Promise<void> {
    await this.db.query(
      `INSERT INTO memberships (id, member_id, home_club_id, plan, status, frozen_until, version)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [this.id, this.memberId, this.homeClubId, this.plan, this.status, this.frozenUntil, this.version],
    );
  }

  /** Optimistic check: fails if someone else saved this row since we loaded it. */
  async update(): Promise<void> {
    const { rowCount } = await this.db.query(
      `UPDATE memberships
          SET home_club_id = $2, plan = $3, status = $4, frozen_until = $5, version = version + 1
        WHERE id = $1 AND version = $6`,
      [this.id, this.homeClubId, this.plan, this.status, this.frozenUntil, this.version],
    );
    if (rowCount !== 1) throw new StaleRowError(`Membership ${this.id} was changed by someone else`);
    this.version++;
  }

  async delete(): Promise<void> {
    await this.db.query("DELETE FROM memberships WHERE id = $1", [this.id]);
  }
}

const SELECT = "SELECT id, member_id, home_club_id, plan, status, frozen_until, version FROM memberships";

export class MembershipFinder {
  constructor(private readonly db: SqlClient) {}

  async findById(id: string): Promise<MembershipGateway | null> {
    const { rows } = await this.db.query<MembershipRecord>(`${SELECT} WHERE id = $1`, [id]);
    return rows[0] ? new MembershipGateway(this.db, rows[0]) : null;
  }

  async findActiveByClub(clubId: string): Promise<MembershipGateway[]> {
    const { rows } = await this.db.query<MembershipRecord>(
      `${SELECT} WHERE home_club_id = $1 AND status = 'active' ORDER BY id`,
      [clubId],
    );
    return rows.map((r) => new MembershipGateway(this.db, r));
  }
}
```

The business rules live in transaction scripts that use the gateway:

```typescript
export class RuleViolation extends Error {}

const MAX_FREEZE_DAYS = 90;

export async function freezeMembership(
  finder: MembershipFinder,
  membershipId: string,
  until: Date,
  today = new Date(),
): Promise<void> {
  const membership = await finder.findById(membershipId);
  if (!membership) throw new RuleViolation("Membership not found");
  if (membership.status !== "active") throw new RuleViolation(`Cannot freeze a ${membership.status} membership`);

  const days = Math.ceil((until.getTime() - today.getTime()) / 86_400_000);
  if (days < 7 || days > MAX_FREEZE_DAYS) throw new RuleViolation("Freeze must last 7 to 90 days");

  membership.status = "frozen";
  membership.frozenUntil = until;
  await membership.update(); // only this row, only these columns, with a version check
}

export async function closeClub(finder: MembershipFinder, closingClubId: string, newClubId: string): Promise<number> {
  const memberships = await finder.findActiveByClub(closingClubId);
  for (const membership of memberships) {
    membership.homeClubId = newClubId;
    await membership.update();
  }
  return memberships.length;
}
```

The scripts now read like the business process: find the membership, check the rules, change two fields, save. The gateway handles column names, type conversion, and the version check that prevents the lost-update bug described earlier. If you later move `freezeMembership`'s rules onto the gateway itself, you will have turned it into an [Active Record](../active-record/), which is a legitimate next step when the logic is simple and per row.

## When to use

- Your business logic is written as [Transaction Script](../transaction-script/) and mostly works on one record at a time.
- You want typed, named fields and a single place for column mapping and SQL per table, with an object-per-record feel.
- You want to keep business rules out of persistence code (otherwise [Active Record](../active-record/) is simpler).
- The database schema is a good fit for how the code thinks about the data, so mirroring it is not a burden.
- You are generating data access code from the schema and want a predictable, mechanical shape.

## When to not use

- Your code works on sets of rows (totals, allocations, batch updates); a [Table Data Gateway](../table-data-gateway/) returning record sets fits better.
- You have a [Domain Model](../domain-model/) whose structure differs from the tables. Use a [Data Mapper](../data-mapper/); using row gateways underneath a domain model means writing a second mapping layer by hand.
- Logic per record is simple and you are happy to have it on the persistence object; [Active Record](../active-record/) removes a class.
- Performance-sensitive bulk operations would load thousands of objects only to issue thousands of single-row updates; write a set-based `UPDATE` instead.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Object-per-record interface with typed, named fields | Mirrors the schema, so schema changes ripple into callers |
| SQL and column mapping isolated per table | Loads whole rows even when you need one column |
| Keeps business logic separate from persistence | Two classes per table (gateway and finder) to maintain |
| Easy to generate from database metadata | Per-row saves are inefficient for bulk work |
| Natural place for optimistic version checks | Without an [Identity Map](../identity-map/), the same row can be loaded twice and updated inconsistently |

The central tension is between object convenience and database shape. A row data gateway gives procedural code the comfort of objects without pretending those objects are a domain model. That is its strength in script-based codebases and its weakness everywhere else: the moment you want behavior on the object, you drift toward Active Record, and the moment you want the object's shape to differ from the table, you need a Data Mapper. Treat it as the right tool for record-at-a-time scripts against a schema you are happy to mirror.

## Implementation notes

- **Keep finders separate.** A separate finder class (or module) is easier to replace with an in-memory fake than static methods on the gateway.
- **Convert types at the boundary.** Dates, decimals, enumerations, and booleans should be converted when the gateway is built and when it is saved, never in callers.
- **Use optimistic locking.** A version column checked in `update()`, as in the example, prevents lost updates; see [Optimistic Offline Lock](../optimistic-offline-lock/).
- **Consider an identity map.** If one request might load the same row through two paths, an [Identity Map](../identity-map/) in the finder ensures both paths get the same gateway instance.
- **Update only what changed, if it matters.** Tracking dirty fields and updating only those reduces write conflicts on wide tables.
- **Generate them.** Row gateways are mechanical, which makes them a good candidate for code generation from the schema.
- **Resist adding logic.** If you need behavior on the record, decide consciously to switch to Active Record rather than letting rules accumulate.

## Known uses

- Fowler's PoEAA presents the pattern with a person table example and recommends it alongside Transaction Script.
- Many code generators for Java, .NET, and PHP have produced one class per table with fields per column plus save and delete methods, used with separate finder or "peer" classes. The PHP Propel library's early versions used this kind of object-plus-peer split.
- Zend Framework 1 shipped `Zend_Db_Table_Row` as a row gateway paired with `Zend_Db_Table` as a table gateway.

## Related patterns

- [Table Data Gateway](../table-data-gateway/): one object per table instead of per row; better for set-based work.
- [Active Record](../active-record/): a row data gateway with business logic added.
- [Data Mapper](../data-mapper/): the right choice when domain objects differ from the table shape.
- [Transaction Script](../transaction-script/): the usual caller, holding the business rules.
- [Identity Map](../identity-map/): ensures one gateway instance per row within a session.
- [Gateway](../gateway/): the general pattern of wrapping an external resource.
- [Domain Model](../domain-model/): when row gateways stop being enough.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002, chapter 10, "Data Source Architectural Patterns". <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Row Data Gateway", PoEAA catalog. <https://martinfowler.com/eaaCatalog/rowDataGateway.html>
- Martin Fowler, "Active Record", PoEAA catalog. <https://martinfowler.com/eaaCatalog/activeRecord.html>
- Martin Fowler, "Gateway", martinfowler.com, 2021. <https://martinfowler.com/articles/gateway-pattern.html>
- Deepak Alur, John Crupi, and Dan Malks, *Core J2EE Patterns: Best Practices and Design Strategies*, 2nd edition, Prentice Hall, 2003. Data Access Object and Transfer Object patterns.
- Wikipedia, "Row data gateway". <https://en.wikipedia.org/wiki/Row_data_gateway>
- Wikipedia, "Optimistic concurrency control". <https://en.wikipedia.org/wiki/Optimistic_concurrency_control>
