---
title: Foreign Key Mapping
slug: foreign-key-mapping
category: enterprise-application
kind: pattern
summary: Map an object reference to a foreign key column in the referring table, and map a collection to the foreign keys that point back at its owner.
aliases:
  - Foreign Key Association
tags:
  - object-relational-mapping
  - persistence
  - associations
  - relational-databases
related:
  - association-table-mapping
  - dependent-mapping
  - identity-field
  - identity-map
  - lazy-load
  - data-mapper
  - unit-of-work
  - n-1-query-problem
---

# Foreign Key Mapping

## Summary

Foreign Key Mapping turns a reference between two objects into a [foreign key](https://en.wikipedia.org/wiki/Foreign_key) between their tables. A single-valued reference becomes a column in the referring row that holds the other row's key; a collection is stored the other way around, as foreign keys in the child rows that point back at the owner. The mapper translates between in-memory references and key values in both directions.

## Also known as

Foreign Key Association. Most object-relational mapping (ORM) tools describe it through their annotations rather than a name: "many-to-one" and "one-to-many" in Hibernate and the Java Persistence API, "belongs_to" and "has_many" in Rails, and "required" or "optional" relationships in Entity Framework Core.

## Intent

Preserve the links between objects when you store them in a relational database, using the database's own mechanism for links, so that you can rebuild the object graph on load and keep referential integrity enforced by the database.

## Problem

Objects refer to each other directly. In a support desk application, an `Agent` object holds a reference to the `Team` it belongs to, and a `Team` holds a list of its agents. Those references are memory addresses. They mean nothing once the process exits, and a relational table cannot store them.

Tables link rows a different way: by storing the key of another row as an ordinary value. The [object-relational impedance mismatch](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch) shows up sharply here. Objects can hold a collection of references in one field, while a relational column holds one value, so a team cannot keep "a list of agent IDs" in a single cell without abandoning [first normal form](https://en.wikipedia.org/wiki/First_normal_form). A one-to-many link has to be flipped: the many side holds the key, and the one side finds its children with a query.

So you need a disciplined translation. On save, turn each reference into a key. On load, turn each key back into a reference, without creating a second copy of an object that is already in memory. And when someone changes a collection (moves an agent from Billing to Escalations), figure out which rows to update.

## Context and forces

- **Objects navigate both ways; tables store one direction.** A team lists its agents and an agent knows its team, yet the database records the link once, in `agents.team_id`.
- **Identity must survive the round trip.** Two agents on the same team must reference the same `Team` object after loading. Otherwise edits to one copy silently disappear.
- **Collections change in place.** Code adds and removes elements from lists; the database needs inserts, updates, or deletes for specific rows.
- **Loading too eagerly is expensive.** Following every foreign key on load can pull half the database into memory. Following them lazily can produce one query per row.
- **The database can protect you.** A foreign key constraint rejects orphaned references. Mapping onto real constraints keeps bad data out even when application code has bugs.
- **Write order matters.** A row must exist before another row can reference it, and a parent cannot be deleted while children still point at it.

## Solution

Give every mapped object an [Identity Field](../identity-field/) so that it has a key that other rows can store. Then map each association according to its direction:

- **Single-valued reference.** Add a foreign key column to the referring object's table. On save, write the referenced object's key (or null). On load, read the key and ask the other mapper for the object, checking an [Identity Map](../identity-map/) first so that you reuse an object that is already loaded.
- **Collection (one-to-many).** Put a foreign key in the child table pointing at the owner. On load, query the child table by owner key. On save, compare the collection with what the database holds and update the children that joined or left.

There are three common ways to save a changed collection. You can delete every child row and reinsert, which is only safe when the children belong exclusively to the owner (see [Dependent Mapping](../dependent-mapping/)). You can make the child the only side that is saved: the child's foreign key reflects its back-reference, and the owner's list is a read-only view. Or you can diff the collection against the stored keys and issue targeted updates. The diff works for children that have a life of their own, like agents, which must never be deleted just because they left a team.

Participants:

- **Referring object** (`Agent`), which holds a reference in memory and a foreign key column in its table.
- **Referenced object** (`Team`), whose Identity Field supplies the key.
- **Mappers**, one per class, which convert keys to references and back.
- **Identity Map**, which guarantees one in-memory object per row.

## Structure

```mermaid
flowchart LR
  subgraph Memory["In memory"]
    T["Team<br/>id, name<br/>members: Agent[]"]
    A["Agent<br/>id, name<br/>team: Team or null"]
  end
  subgraph Database["Database"]
    TT["teams<br/>id PK<br/>name"]
    AT["agents<br/>id PK<br/>name<br/>team_id FK"]
  end
  A -- "team" --> T
  T -- "members" --> A
  AT -- "team_id references teams.id" --> TT
  M["Mappers + Identity Map"] -. "key to reference" .-> Memory
  M -. "reference to key" .-> Database
```

In memory, the association is navigable in both directions. In the database it lives in one place: the `team_id` column on `agents`. The mappers read that column to fill both the agent's `team` field and the team's `members` list, and they write it back when either side changes. The identity map sits between them so that every agent on Billing points at the same `Team` instance.

## Example

The example uses a small SQL interface shaped like the common Node.js PostgreSQL clients. Both mappers share an identity map, and `TeamMapper.saveMembership` diffs the collection rather than deleting agents.

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

class Team {
  readonly members: Agent[] = [];
  constructor(readonly id: number, public name: string) {}
}

class Agent {
  constructor(readonly id: number, public name: string, public team: Team | null) {}
}

type TeamRow = { id: number; name: string };
type AgentRow = { id: number; name: string; team_id: number | null };

class IdentityMap {
  readonly teams = new Map<number, Team>();
  readonly agents = new Map<number, Agent>();
}

class TeamMapper {
  constructor(private readonly db: Sql, private readonly map: IdentityMap) {}

  async find(id: number): Promise<Team> {
    const cached = this.map.teams.get(id);
    if (cached) return cached;

    const [row] = await this.db.query<TeamRow>("SELECT id, name FROM teams WHERE id = $1", [id]);
    if (!row) throw new Error(`Team ${id} not found`);
    const team = new Team(row.id, row.name);
    this.map.teams.set(id, team); // register before loading members to stop cycles

    const rows = await this.db.query<AgentRow>(
      "SELECT id, name, team_id FROM agents WHERE team_id = $1 ORDER BY name",
      [id],
    );
    for (const r of rows) {
      const agent = this.map.agents.get(r.id) ?? new Agent(r.id, r.name, team);
      this.map.agents.set(r.id, agent);
      team.members.push(agent);
    }
    return team;
  }

  // Diff the in-memory collection against the stored foreign keys.
  async saveMembership(team: Team, db: Sql = this.db): Promise<void> {
    const stored = await db.query<{ id: number }>("SELECT id FROM agents WHERE team_id = $1", [team.id]);
    const before = new Set(stored.map((r) => r.id));
    const after = new Set(team.members.map((a) => a.id));

    const removed = [...before].filter((id) => !after.has(id));
    const added = [...after].filter((id) => !before.has(id));

    if (removed.length > 0) {
      // The team_id guard stops us from undoing a move another team already saved.
      await db.query("UPDATE agents SET team_id = NULL WHERE id = ANY($1) AND team_id = $2", [removed, team.id]);
    }
    if (added.length > 0) {
      await db.query("UPDATE agents SET team_id = $1 WHERE id = ANY($2)", [team.id, added]);
    }
  }
}

class AgentMapper {
  constructor(
    private readonly db: Sql,
    private readonly map: IdentityMap,
    private readonly teams: TeamMapper,
  ) {}

  async find(id: number): Promise<Agent> {
    const cached = this.map.agents.get(id);
    if (cached) return cached;

    const [row] = await this.db.query<AgentRow>("SELECT id, name, team_id FROM agents WHERE id = $1", [id]);
    if (!row) throw new Error(`Agent ${id} not found`);
    // Single-valued reference: key to object, through the identity map.
    const team = row.team_id === null ? null : await this.teams.find(row.team_id);
    return this.map.agents.get(id) ?? this.register(new Agent(row.id, row.name, team));
  }

  async insert(name: string, team: Team | null): Promise<Agent> {
    const [row] = await this.db.query<{ id: number }>(
      "INSERT INTO agents (name, team_id) VALUES ($1, $2) RETURNING id",
      [name, team?.id ?? null], // object to key
    );
    const agent = this.register(new Agent(row.id, name, team));
    team?.members.push(agent);
    return agent;
  }

  private register(agent: Agent): Agent {
    this.map.agents.set(agent.id, agent);
    return agent;
  }
}

function moveAgent(agent: Agent, to: Team): void {
  const from = agent.team;
  if (from) from.members.splice(from.members.indexOf(agent), 1);
  to.members.push(agent);
  agent.team = to; // keep both sides of the association consistent
}

// Usage: reassign an agent and persist both collections in one transaction.
export async function reassign(db: Sql, agentId: number, toTeamId: number): Promise<void> {
  const map = new IdentityMap();
  const teams = new TeamMapper(db, map);
  const agents = new AgentMapper(db, map, teams);

  const agent = await agents.find(agentId);
  const from = agent.team;
  const to = await teams.find(toTeamId);
  moveAgent(agent, to);

  await db.transaction(async (tx) => {
    await teams.saveMembership(to, tx);
    if (from) await teams.saveMembership(from, tx);
  });
}
```

Notice three details. `find` registers the team in the identity map before it loads members, which keeps a cycle (team loads agent, agent loads team) from recursing forever. `moveAgent` updates both sides of the association, because nothing in memory does it for you. And the `AND team_id = $2` guard makes the save order irrelevant: if Escalations saves first and claims the agent, Billing's later "remove" finds no matching row and leaves the agent alone.

The matching schema is short: `agents.team_id integer NULL REFERENCES teams(id)` plus an index on `team_id`. Many databases do not index foreign key columns automatically, and without the index every `find` on a team scans the whole agents table.

## When to use

- Two classes have a one-to-one or many-to-one relationship, such as an order and its customer, or a shipment and its warehouse.
- A parent has a one-to-many collection of children that are independent objects in their own right, such as a team and its agents.
- You want the database to enforce [referential integrity](https://en.wikipedia.org/wiki/Referential_integrity) on the link with a constraint.
- You are writing or configuring a [Data Mapper](../data-mapper/) and need the default way to persist references.
- Queries in reporting tools must be able to join the tables directly with plain SQL.

## When to not use

- The relationship is many-to-many, such as employees and skills. One foreign key column cannot hold several values; use [Association Table Mapping](../association-table-mapping/).
- The children are owned outright by a single parent, never shared, and never queried alone. [Dependent Mapping](../dependent-mapping/) lets the owner's mapper save them wholesale, without a diff.
- The referenced "object" is really a value with no identity, such as a money amount or address. Use [Embedded Value](../embedded-value/) and store its fields in the owner's row.
- The referenced data lives in another service or database. A foreign key cannot cross that boundary; store the remote identifier as a plain value and accept that nothing enforces it.
- A whole subgraph is only ever loaded and saved as one blob and never queried. [Serialized LOB](../serialized-lob/) may be simpler.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Uses the database's native linking, so constraints, cascades, and joins all work. | Collections are stored backward, so saving a list means diffing or rewriting child rows. |
| Schema stays normalized and readable by any SQL tool. | Loading a graph naively triggers the [N+1 Query Problem](../n-1-query-problem/). |
| One column per reference is cheap to store and index. | Many-to-many links need a different pattern. |
| Works with every relational database and every ORM. | Insert and delete order must respect the constraints, which complicates batching. |
| Bidirectional navigation in memory costs nothing extra in storage. | Both in-memory sides must be kept consistent by hand. |

The central tension is between how objects hold collections and how tables hold links. Foreign Key Mapping embraces the table's view, which buys you integrity, normal form, and plain SQL access, and in exchange your mapping code has to translate collection edits into row updates and decide how much of the graph to load. Most of the bugs live in that translation, especially in the save path for collections and in accidental chains of lazy loads.

## Implementation notes

- **Pick an owning side.** In bidirectional associations, decide which side's state is written. The Java Persistence API calls this the "owning side" and ignores the other side (`mappedBy`) on save. Writing from both sides invites conflicting updates.
- **Batch loads to avoid N+1.** When you load 200 orders, collect their customer IDs and fetch customers in one `WHERE id = ANY($1)` query, or join. Combine with [Lazy Load](../lazy-load/) for references you rarely follow.
- **Order writes by dependency.** Insert parents before children and delete children before parents. A [Unit of Work](../unit-of-work/) can sort its pending changes, or you can declare constraints `DEFERRABLE INITIALLY DEFERRED` in databases that support it.
- **Choose the delete rule on purpose.** `ON DELETE CASCADE` is right for owned children, `SET NULL` suits optional links like the agent's team, and `RESTRICT` protects records you must never orphan.
- **Index every foreign key column** you query by. Constraint checks on parent deletes need it too.
- **Test the move case.** The trickiest bugs appear when an object leaves one collection and joins another in the same transaction. Test both save orders.

## Known uses

- Hibernate and other Java Persistence API providers map `@ManyToOne` and `@OneToMany` associations to foreign key columns, with `@JoinColumn` naming the column.
- Ruby on Rails Active Record implements `belongs_to` and `has_many` with a `<name>_id` column on the child table.
- Entity Framework Core models one-to-many and one-to-one relationships with foreign key properties and can generate the constraints in migrations.
- Django's `ForeignKey` field creates a `<name>_id` column, a constraint, and an index, and exposes the reverse collection through a related manager.

## Related patterns

- [Association Table Mapping](../association-table-mapping/): the alternative for many-to-many links, using a separate link table.
- [Dependent Mapping](../dependent-mapping/): a specialization where the owner's mapper saves exclusively owned children, which simplifies collection updates.
- [Identity Field](../identity-field/): supplies the key that a foreign key stores.
- [Identity Map](../identity-map/): ensures that following a foreign key returns the object already in memory.
- [Lazy Load](../lazy-load/): defers following a foreign key until code touches the reference.
- [Data Mapper](../data-mapper/): the layer that usually implements this mapping.
- [Unit of Work](../unit-of-work/): orders inserts and deletes so that constraints are satisfied.
- [N+1 Query Problem](../n-1-query-problem/): the classic performance trap when following foreign keys one row at a time.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The source of the pattern, in the chapter on object-relational structural patterns. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Foreign Key Mapping", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/foreignKeyMapping.html>
- Bill Karwin, *SQL Antipatterns: Avoiding the Pitfalls of Database Programming*, Pragmatic Bookshelf, 2010. The "Keyless Entry" chapter argues for declaring foreign key constraints. <https://pragprog.com/titles/bksqla/sql-antipatterns/>
- Scott W. Ambler, "Mapping Objects to Relational Databases: O/R Mapping In Detail", Agile Data. <http://www.agiledata.org/essays/mappingObjects.html>
- PostgreSQL documentation, "Constraints" (foreign keys and referential actions). <https://www.postgresql.org/docs/current/ddl-constraints.html>
- Microsoft, "Introduction to relationships", Entity Framework Core documentation. <https://learn.microsoft.com/en-us/ef/core/modeling/relationships>
- Ruby on Rails Guides, "Active Record Associations". <https://guides.rubyonrails.org/association_basics.html>
- Hibernate ORM User Guide, "Associations". <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- Wikipedia, "Foreign key". <https://en.wikipedia.org/wiki/Foreign_key>
