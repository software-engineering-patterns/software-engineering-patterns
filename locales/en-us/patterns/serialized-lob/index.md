---
title: Serialized LOB
slug: serialized-lob
category: enterprise-application
kind: pattern
summary: Save a graph of objects by serializing it into a single large object, text or binary, stored in one column of the owner's row.
aliases:
  - Serialized Large Object
  - JSON Column
  - Document Column
tags:
  - object-relational-mapping
  - persistence
  - serialization
  - relational-databases
related:
  - embedded-value
  - dependent-mapping
  - foreign-key-mapping
  - entity-attribute-value-model
  - polyglot-persistence
  - value-object
  - expand-and-contract
  - data-mapper
---

# Serialized LOB

## Summary

Serialized LOB stores a whole cluster of objects in one database column. Instead of spreading a nested structure across many tables, the mapper [serializes](https://en.wikipedia.org/wiki/Serialization) it to a single large object (LOB), either binary (a [BLOB](https://en.wikipedia.org/wiki/Binary_large_object)) or text (a [CLOB](https://en.wikipedia.org/wiki/Character_large_object), or today usually a JSON column), and deserializes it on load. You give up the ability to query inside the structure with plain SQL in exchange for a far simpler schema and mapper.

## Also known as

Serialized large object. In modern relational databases the common form is a JSON column (`jsonb` in PostgreSQL, `JSON` in MySQL), sometimes called a document column.

## Intent

Persist a complex, deeply nested, or irregular object graph that the application always reads and writes as a unit, without mapping each of its classes to tables.

## Problem

A business intelligence product lets every user build dashboards. A dashboard has rows; each row has panels; each panel has a type (chart, table, KPI tile, text note) and type-specific settings: a chart has a metric, a grouping, a time window, and a list of series colors; a text note has Markdown; a KPI tile has thresholds. Panels can contain nested tab groups with more panels inside. Product managers add a new panel type every few weeks.

Mapping this into tables is miserable. You need `dashboard_rows`, `dashboard_panels`, a way to store type-specific settings (an inheritance mapping for each panel type, or a sparse table of nullable columns), a self-referencing foreign key for nested tab groups, ordering columns everywhere, and a migration for every new panel type. Loading one dashboard takes half a dozen queries or a large join, and saving it means diffing a tree.

Meanwhile the application never asks the database a question about panels. Nobody runs "find all KPI tiles with a red threshold above 90". The only operations are "load dashboard 42" and "save dashboard 42". All that relational structure would buy nothing.

## Context and forces

- **The structure is a tree or graph owned by one entity.** Its parts have no life outside the owner.
- **The structure is irregular and changes often.** Different node types carry different fields, and new types appear regularly.
- **It is read and written as a whole.** No query, report, or join needs to look inside it.
- **Schema migrations are expensive.** Every change to a table-per-node mapping touches the database schema, often in production.
- **Opaque data is hard to work with.** Data inside the LOB cannot be constrained, indexed, or joined by default, and ad hoc analysis becomes harder.
- **Serialized formats outlive code.** Data written by last year's code must still load with this year's classes.

## Solution

Choose an owner entity with its own table and identity. Add a single LOB column to that table. On save, the owner's mapper serializes the dependent graph into that column; on load, it reads the column and rebuilds the graph.

Prefer a text format you control (usually JSON) over a language's native binary serialization. Text is readable when debugging, survives language and library upgrades, and can be partially queried by databases that understand it. Native binary formats (Java serialization, .NET `BinaryFormatter`, Python `pickle`) tie stored data to class layouts, break when classes are renamed, and in several cases are dangerous to deserialize from untrusted sources.

Write an explicit schema version into the serialized data, and upgrade old versions when you read them. That gives you a migration path without touching the database schema.

Keep anything that other objects reference outside the LOB. If a panel refers to a saved metric definition that other dashboards also use, store the metric's ID inside the LOB, not a copy of the metric. Otherwise you get duplicated data that drifts out of sync, and an object inside the LOB can never be the target of a foreign key.

Participants:

- **Owner** (`Dashboard`), an entity stored in a normal row with its own key and any columns you need to query by.
- **Serialized graph** (rows, panels, settings), plain data with no persistence code.
- **Owner's mapper**, which serializes, deserializes, validates, and upgrades versions.

## Structure

```mermaid
flowchart LR
  subgraph Memory["In memory"]
    D["Dashboard<br/>id, ownerId, title"]
    L["Layout v2"]
    R1["Row"]
    P1["ChartPanel"]
    P2["KpiPanel"]
    P3["TabGroup"]
    P4["TextPanel"]
    D --> L --> R1
    R1 --> P1
    R1 --> P2
    R1 --> P3 --> P4
  end
  subgraph Row["dashboards row"]
    C["id | owner_id | title | updated_at | layout (jsonb)"]
  end
  Mapper["DashboardMapper<br/>serialize, validate, upgrade"]
  Memory -- "JSON.stringify" --> Mapper
  Mapper -- "one column" --> Row
  Row -- "parse + upgrade" --> Mapper
```

The owner's queryable facts (owner, title, update time) live in ordinary columns, because the application lists and filters dashboards by them. Everything below the layout node is one JSON value in one column. The mapper is the only place that knows about versions.

## Example

The layout is a discriminated union of panel types. The mapper validates structure on load and upgrades version 1 layouts, which stored a flat panel list, to version 2, which groups panels into rows.

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

type Panel =
  | { kind: "chart"; metricId: string; groupBy: string; windowDays: number }
  | { kind: "kpi"; metricId: string; warnAt: number; alertAt: number }
  | { kind: "text"; markdown: string }
  | { kind: "tabs"; tabs: { title: string; panels: Panel[] }[] };

interface LayoutV2 {
  version: 2;
  rows: { heightPx: number; panels: Panel[] }[];
}

interface LayoutV1 {
  version: 1;
  panels: Panel[]; // flat list, one panel per row
}

class Dashboard {
  constructor(
    readonly id: string,
    readonly ownerId: string,
    public title: string,
    public layout: LayoutV2,
    readonly updatedAt: Date,
  ) {}

  addRow(...panels: Panel[]): void {
    this.layout = { ...this.layout, rows: [...this.layout.rows, { heightPx: 320, panels }] };
  }

  // Referenced metrics live in their own table; the LOB only holds their IDs.
  metricIds(): Set<string> {
    const ids = new Set<string>();
    const visit = (p: Panel): void => {
      if (p.kind === "chart" || p.kind === "kpi") ids.add(p.metricId);
      if (p.kind === "tabs") p.tabs.forEach((t) => t.panels.forEach(visit));
    };
    this.layout.rows.forEach((r) => r.panels.forEach(visit));
    return ids;
  }
}

function isPanel(x: unknown): x is Panel {
  if (typeof x !== "object" || x === null || !("kind" in x)) return false;
  const p = x as Record<string, unknown>;
  switch (p.kind) {
    case "chart": return typeof p.metricId === "string" && typeof p.windowDays === "number";
    case "kpi": return typeof p.metricId === "string" && typeof p.alertAt === "number";
    case "text": return typeof p.markdown === "string";
    case "tabs": return Array.isArray(p.tabs) && p.tabs.every((t: { panels?: unknown }) => Array.isArray(t.panels) && t.panels.every(isPanel));
    default: return false;
  }
}

function upgrade(raw: unknown): LayoutV2 {
  const doc = raw as { version?: number; panels?: unknown[]; rows?: { heightPx: number; panels: unknown[] }[] };
  if (doc.version === 1 && Array.isArray(doc.panels) && doc.panels.every(isPanel)) {
    return { version: 2, rows: (doc as LayoutV1).panels.map((p) => ({ heightPx: 320, panels: [p] })) };
  }
  if (doc.version === 2 && Array.isArray(doc.rows) && doc.rows.every((r) => r.panels.every(isPanel))) {
    return doc as LayoutV2;
  }
  throw new Error(`Unreadable layout version ${String(doc.version)}`);
}

type DashboardRow = { id: string; owner_id: string; title: string; layout: unknown; updated_at: Date };

class DashboardMapper {
  constructor(private readonly db: Sql) {}

  async find(id: string): Promise<Dashboard | undefined> {
    const [row] = await this.db.query<DashboardRow>(
      "SELECT id, owner_id, title, layout, updated_at FROM dashboards WHERE id = $1",
      [id],
    );
    if (!row) return undefined;
    // The driver parses jsonb for us; we still validate and upgrade it.
    return new Dashboard(row.id, row.owner_id, row.title, upgrade(row.layout), row.updated_at);
  }

  async save(d: Dashboard): Promise<Date> {
    const rows = await this.db.query<{ updated_at: Date }>(
      `UPDATE dashboards
          SET title = $2, layout = $3::jsonb, updated_at = now()
        WHERE id = $1 AND updated_at = $4
        RETURNING updated_at`,
      [d.id, d.title, JSON.stringify(d.layout), d.updatedAt],
    );
    if (rows.length === 0) throw new Error(`Dashboard ${d.id} was modified elsewhere; reload and retry`);
    return rows[0].updated_at;
  }
}

// Usage: add an on-call row to an existing dashboard.
export async function addOnCallRow(db: Sql, dashboardId: string): Promise<void> {
  const mapper = new DashboardMapper(db);
  const dashboard = await mapper.find(dashboardId);
  if (!dashboard) throw new Error(`No dashboard ${dashboardId}`);

  dashboard.addRow(
    { kind: "kpi", metricId: "open-incidents", warnAt: 3, alertAt: 5 },
    { kind: "chart", metricId: "p95-latency", groupBy: "service", windowDays: 7 },
    { kind: "text", markdown: "Escalate via the **#oncall** channel." },
  );
  await mapper.save(dashboard);
}
```

The rewrite of the whole column on every save is the point: the mapper never diffs the tree. Version 1 layouts are upgraded in memory on read and written back as version 2 the next time the dashboard is saved, so old data migrates lazily. The `updated_at` check makes concurrent edits fail loudly rather than one user silently overwriting another's layout. And `metricIds()` shows the one cross-reference rule in action: metrics are shared, so the LOB stores only their IDs.

## When to use

- A structure is owned by a single entity and always loaded and saved with it: dashboard layouts, form definitions, workflow graphs, user preferences, pricing rule trees.
- The structure is irregular or polymorphic, and a table-per-node mapping would need many sparse tables.
- The shape evolves faster than you want to run schema migrations.
- You need an immutable snapshot, such as the exact cart contents and price breakdown at checkout, kept for audit and never edited.
- The database offers a JSON type, so you can still add targeted indexes or constraints later if a field becomes important.

## When to not use

- You need to query, join, or aggregate on fields inside the structure regularly. Map those fields to columns ([Embedded Value](../embedded-value/)) or tables ([Dependent Mapping](../dependent-mapping/)).
- Other entities need to reference parts of the structure. Nothing can hold a foreign key into a blob; use [Foreign Key Mapping](../foreign-key-mapping/).
- The structure contains data that is shared and must stay consistent, such as customer names or product prices. Copies inside many LOBs drift apart.
- Several users edit different parts of the same structure concurrently. Rewriting the whole column turns every edit into a potential conflict.
- You are reaching for it to avoid designing a schema for core business data. That path usually leads to the same problems as the [Entity-Attribute-Value Model](../entity-attribute-value-model/): weak typing, no integrity, and painful reporting.

## Trade-offs

| Pros | Cons |
| --- | --- |
| One column replaces many tables; the mapper is a few lines. | Plain SQL cannot see inside without database-specific JSON operators. |
| Loading and saving a whole graph is one read and one write. | No foreign keys, no check constraints, and little type checking inside the LOB. |
| Irregular and polymorphic structures fit naturally. | Every save rewrites the whole value, even for a one-field change. |
| Shape changes need code, not schema migrations. | Old serialized data must be upgraded by code forever, or migrated in bulk. |
| Easy to snapshot and version as an immutable document. | Shared data copied into the LOB goes stale; identity inside the LOB is lost. |

The central tension is flexibility against database guarantees. Serialized LOB moves structure out of the schema and into application code, which makes change cheap and loading fast, and it makes the database blind to everything inside the column. That blindness is fine for data only the owning application reads. It becomes a serious cost when reports, other services, or integrity rules need to look inside, so choose the boundary carefully and keep queryable facts in real columns beside the LOB.

## Implementation notes

- **Prefer JSON or another documented format** over native object serialization. Language-native binary formats break on class changes and can be a security risk; OWASP warns about deserializing untrusted data.
- **Version every document.** A `version` field and an upgrade function per version cost little and save you from guessing later. Pair lazy upgrades with an occasional bulk rewrite so that old versions eventually disappear, much like [Expand and Contract](../expand-and-contract/) for columns.
- **Validate on read.** Treat stored JSON as untrusted input; a schema validator or type guard catches corrupt or hand-edited rows early.
- **Promote fields when queries appear.** If a field starts showing up in `WHERE` clauses, copy it into a real column (or a generated column, in databases that support them) and index it.
- **Mind the size.** Databases store large values out of line (PostgreSQL calls this TOAST), which makes very large LOBs slower to read and update. Keep documents to kilobytes, not megabytes.
- **Use the database's JSON support deliberately.** `jsonb` indexes and operators can rescue an occasional query, but if you rely on them heavily, a document database may suit better; see [Polyglot Persistence](../polyglot-persistence/).

## Known uses

- PostgreSQL's `json` and `jsonb` types, MySQL's `JSON` type, and SQLite's JSON functions are widely used to hold serialized object graphs inside relational rows.
- Ruby on Rails Active Record's `serialize` and `store` methods persist hashes and objects into a single text or JSON column.
- Entity Framework Core can map owned types to a JSON column with `ToJson` since version 7.
- Hibernate 6 supports mapping embeddable and collection types to JSON columns with `@JdbcTypeCode(SqlTypes.JSON)`.

## Related patterns

- [Embedded Value](../embedded-value/): flattens a small value into typed columns; use it when you need to query the fields.
- [Dependent Mapping](../dependent-mapping/): maps owned children to their own table, keeping them queryable at the cost of more mapping code.
- [Foreign Key Mapping](../foreign-key-mapping/): required for anything other entities must reference.
- [Value Object](../value-object/): serialized graphs are easiest to handle when their parts are immutable values.
- [Entity-Attribute-Value Model](../entity-attribute-value-model/): another way to escape a fixed schema, with different and often worse trade-offs.
- [Polyglot Persistence](../polyglot-persistence/): when most of your data is document-shaped, a document store may be a better home.
- [Expand and Contract](../expand-and-contract/): the schema-migration discipline that version upgrades inside the LOB mirror.
- [Data Mapper](../data-mapper/): the owner's mapper performs serialization.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The source of the pattern. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Serialized LOB", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/serializedLOB.html>
- Martin Fowler, "EmbeddedDocument", martinfowler.com bliki. On handling JSON documents passed through an application. <https://martinfowler.com/bliki/EmbeddedDocument.html>
- PostgreSQL documentation, "JSON Types". <https://www.postgresql.org/docs/current/datatype-json.html>
- PostgreSQL documentation, "TOAST". <https://www.postgresql.org/docs/current/storage-toast.html>
- Ruby on Rails API, "ActiveRecord::AttributeMethods::Serialization::ClassMethods". <https://api.rubyonrails.org/classes/ActiveRecord/AttributeMethods/Serialization/ClassMethods.html>
- OWASP, "Deserialization Cheat Sheet". <https://cheatsheetseries.owasp.org/cheatsheets/Deserialization_Cheat_Sheet.html>
- Martin Kleppmann, *Designing Data-Intensive Applications*, O'Reilly, 2017. Chapter 4 discusses encoding formats and schema evolution.
- Wikipedia, "Serialization". <https://en.wikipedia.org/wiki/Serialization>
