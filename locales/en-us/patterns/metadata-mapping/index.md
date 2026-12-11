---
title: Metadata Mapping
slug: metadata-mapping
category: enterprise-application
kind: pattern
summary: Describe how object fields correspond to database columns as data, and let one generic mapper read that description instead of hand-writing mapping code for every class.
aliases:
  - Mapping Metadata
  - Declarative Mapping
tags:
  - object-relational-mapping
  - persistence
  - metaprogramming
  - configuration
related:
  - data-mapper
  - query-object
  - repository
  - identity-field
  - convention-over-configuration
  - class-table-inheritance
  - interpreter
---

# Metadata Mapping

## Summary

Metadata Mapping holds the details of an object-relational mapping, such as which table a class lives in and which column each field maps to, in a declarative description rather than in hand-written code. A single generic mapper reads that description to build SQL and to turn rows into objects and back. The description can come from configuration files, annotations or decorators in the code, or a plain data structure, and it can be interpreted at run time or used to generate code ahead of time.

## Also known as

Mapping metadata, declarative mapping. In practice it shows up under the names of the mechanisms that carry it: Hibernate mapping files, Jakarta Persistence annotations, Entity Framework Core's fluent model configuration, and decorators in TypeScript ORMs.

## Intent

Remove the repetitive, error-prone code that copies each field between an object and a row, by expressing the correspondence once as data and implementing the copying, query building, and type conversion once, generically.

## Problem

You are building a clinic scheduling system with a hand-written [Data Mapper](../data-mapper/) layer. The `AppointmentMapper` has a `SELECT` listing eleven columns, an `INSERT` listing the same eleven, an `UPDATE` listing ten of them, and a `load` method that copies eleven fields from the row, converting `starts_at` from a string to a `Date` and `status` from a text code to a union type. The `PatientMapper`, `ClinicianMapper`, `RoomMapper`, and `InvoiceMapper` are the same shape with different names.

Then someone adds `telehealth_url` to appointments. They add it to the `SELECT` and to `load`, forget the `UPDATE`, and for two weeks every rescheduled appointment silently drops its video link. A code review would have needed to compare five lists of column names by eye to catch it.

This code is not hard, it is just tedious, and tedium breeds exactly this kind of bug. Every mapper repeats the same algorithm. Only the names and conversions differ, and those are facts, not logic.

## Context and forces

- **Mapping code is highly repetitive.** The same algorithm (list columns, bind parameters, convert types, construct objects) appears once per class.
- **Repetition causes drift.** Lists of columns in `SELECT`, `INSERT`, `UPDATE`, and `load` must agree, and nothing forces them to.
- **The mapping is information that other tools want.** Migrations, schema validation, query builders, and admin screens all need to know the same table and column names.
- **Generic code is harder to read and debug.** A stack trace through a reflective engine says less than one through `AppointmentMapper.load`.
- **Not every mapping is regular.** Some fields need custom conversions, computed columns, or joins that a simple description cannot express.
- **Performance matters on hot paths.** Interpreting metadata on every row costs something compared to straight-line code.

## Solution

Describe the mapping as data. For each class, record the table name, which field is the identity, and for each field its column name and any conversion between database and domain representations. Then write one generic mapper that, given a class's metadata, can build the column lists, generate `SELECT`, `INSERT`, and `UPDATE` statements, translate field names to column names in queries, and load rows into objects.

There are two ways to use the metadata:

- **Reflective (interpreted) mapping**: the generic mapper reads the metadata at run time and uses [reflection](https://en.wikipedia.org/wiki/Reflective_programming) or dynamic property access to move values. It is flexible and needs no build step.
- **Code generation**: a tool reads the metadata and emits ordinary mapper classes as source code, which you compile and run like hand-written code. It is fast and easy to step through, at the cost of a build step and generated files to manage.

The participants are:

- **Mapping metadata**: the description of tables, columns, identity, and conversions. It may live in a separate file, in annotations or decorators on the domain classes, or in a typed data structure.
- **Generic mapper**: the code that interprets the metadata to perform database operations for any mapped class.
- **Type converters**: small objects that translate between column values and domain values (dates, enums, money, JSON).
- **Domain classes**: ideally unaware of the database, apart from any annotations you choose to place on them.

## Structure

```mermaid
classDiagram
    class EntityMap~T~ {
        +table: string
        +key: keyof T
        +fields: FieldMap~T~
    }
    class FieldSpec~V~ {
        +column: string
        +converter?: Converter~V~
    }
    class Converter~V~ {
        +toDb(value: V) unknown
        +fromDb(raw: unknown) V
    }
    class MetadataMapper~T~ {
        +findById(id) T
        +findWhere(criteria) T[]
        +insert(entity: T)
        +update(entity: T)
    }
    class Sql {
        +query(text, params) Row[]
    }
    EntityMap *-- FieldSpec : one per field
    FieldSpec --> Converter
    MetadataMapper --> EntityMap : reads
    MetadataMapper --> Sql : runs generated SQL
```

Each domain type has one `EntityMap` that names the table, the key, and a `FieldSpec` for every field. The `MetadataMapper` is written once. When asked to load, it builds the column list from the metadata, runs the query, and walks the field specs to copy and convert each value into a new object. When asked to save, it walks the same specs in the other direction. Because `SELECT`, `INSERT`, and `UPDATE` all come from one list, they cannot drift apart.

## Example

Start with the domain types and a few reusable converters:

```typescript
export type AppointmentStatus = "booked" | "checked_in" | "completed" | "cancelled";

export interface Appointment {
  id: string;
  clinicId: string;
  patientId: string;
  clinicianId: string;
  startsAt: Date;
  durationMinutes: number;
  status: AppointmentStatus;
  telehealthUrl: string | null;
}

export interface Patient {
  id: string;
  fullName: string;
  dateOfBirth: Date;
  email: string | null;
  allergies: string[];
}

export interface Converter<V> {
  toDb(value: V): unknown;
  fromDb(raw: unknown): V;
}

export const timestamp: Converter<Date> = {
  toDb: (d) => d.toISOString(),
  fromDb: (raw) => (raw instanceof Date ? raw : new Date(String(raw))),
};

export const jsonArray: Converter<string[]> = {
  toDb: (values) => JSON.stringify(values),
  fromDb: (raw) => (typeof raw === "string" ? (JSON.parse(raw) as string[]) : (raw as string[])),
};

export function oneOf<V extends string>(allowed: readonly V[]): Converter<V> {
  return {
    toDb: (v) => v,
    fromDb: (raw) => {
      if (typeof raw === "string" && (allowed as readonly string[]).includes(raw)) return raw as V;
      throw new Error(`Unexpected value ${String(raw)}; expected one of ${allowed.join(", ")}`);
    },
  };
}
```

The metadata is plain, typed data. The mapped type `FieldMap<T>` requires an entry for every property of `T`, so adding `telehealthUrl` to `Appointment` without mapping it is a compile error rather than a silent data loss.

```typescript
export interface FieldSpec<V> {
  column: string;
  converter?: Converter<V>;
}

export type FieldMap<T> = { [K in keyof T]-?: FieldSpec<T[K]> };

export interface EntityMap<T> {
  table: string;
  key: keyof T & string;
  fields: FieldMap<T>;
}

export const appointmentMap: EntityMap<Appointment> = {
  table: "appointments",
  key: "id",
  fields: {
    id: { column: "id" },
    clinicId: { column: "clinic_id" },
    patientId: { column: "patient_id" },
    clinicianId: { column: "clinician_id" },
    startsAt: { column: "starts_at", converter: timestamp },
    durationMinutes: { column: "duration_minutes" },
    status: { column: "status", converter: oneOf(["booked", "checked_in", "completed", "cancelled"]) },
    telehealthUrl: { column: "telehealth_url" },
  },
};

export const patientMap: EntityMap<Patient> = {
  table: "patients",
  key: "id",
  fields: {
    id: { column: "id" },
    fullName: { column: "full_name" },
    dateOfBirth: { column: "date_of_birth", converter: timestamp },
    email: { column: "email" },
    allergies: { column: "allergies_json", converter: jsonArray },
  },
};
```

One generic mapper serves every entity. It interprets the metadata at run time:

```typescript
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
}

type Row = Record<string, unknown>;
type Entry = [property: string, spec: FieldSpec<unknown>];

export class MetadataMapper<T> {
  private readonly entries: Entry[];
  private readonly selectList: string;

  constructor(private readonly db: Sql, private readonly map: EntityMap<T>) {
    this.entries = Object.entries(map.fields) as Entry[];
    this.selectList = this.entries.map(([, spec]) => spec.column).join(", ");
  }

  async findById(id: T[keyof T & string]): Promise<T | undefined> {
    const keyColumn = this.columnFor(this.map.key);
    const [row] = await this.db.query<Row>(
      `SELECT ${this.selectList} FROM ${this.map.table} WHERE ${keyColumn} = $1`,
      [id],
    );
    return row ? this.load(row) : undefined;
  }

  async findWhere(criteria: Partial<T>): Promise<T[]> {
    const params: unknown[] = [];
    const conditions = Object.entries(criteria).map(([property, value]) => {
      const spec = this.specFor(property);
      params.push(spec.converter ? spec.converter.toDb(value) : value);
      return `${spec.column} = $${params.length}`;
    });
    const where = conditions.length ? ` WHERE ${conditions.join(" AND ")}` : "";
    const rows = await this.db.query<Row>(`SELECT ${this.selectList} FROM ${this.map.table}${where}`, params);
    return rows.map((row) => this.load(row));
  }

  async insert(entity: T): Promise<void> {
    const columns = this.entries.map(([, spec]) => spec.column);
    const placeholders = columns.map((_, i) => `$${i + 1}`);
    await this.db.query(
      `INSERT INTO ${this.map.table} (${columns.join(", ")}) VALUES (${placeholders.join(", ")})`,
      this.valuesOf(entity, this.entries),
    );
  }

  async update(entity: T): Promise<void> {
    const nonKey = this.entries.filter(([property]) => property !== this.map.key);
    const assignments = nonKey.map(([, spec], i) => `${spec.column} = $${i + 1}`);
    const keyColumn = this.columnFor(this.map.key);
    await this.db.query(
      `UPDATE ${this.map.table} SET ${assignments.join(", ")} WHERE ${keyColumn} = $${nonKey.length + 1}`,
      [...this.valuesOf(entity, nonKey), entity[this.map.key]],
    );
  }

  columnFor(property: string): string {
    return this.specFor(property).column;
  }

  private specFor(property: string): FieldSpec<unknown> {
    const entry = this.entries.find(([p]) => p === property);
    if (!entry) throw new Error(`${this.map.table}: no mapping for property "${property}"`);
    return entry[1];
  }

  private valuesOf(entity: T, entries: Entry[]): unknown[] {
    const source = entity as Record<string, unknown>;
    return entries.map(([property, spec]) =>
      spec.converter ? spec.converter.toDb(source[property]) : source[property],
    );
  }

  private load(row: Row): T {
    const entity: Record<string, unknown> = {};
    for (const [property, spec] of this.entries) {
      const raw = row[spec.column];
      entity[property] = spec.converter && raw !== null ? spec.converter.fromDb(raw) : raw;
    }
    return entity as T;
  }
}
```

Usage is the same for every mapped type, and adding a sixth entity means writing metadata, not a mapper:

```typescript
const appointments = new MetadataMapper(db, appointmentMap);
const patients = new MetadataMapper(db, patientMap);

const todaysBookings = await appointments.findWhere({ clinicId: "c-17", status: "booked" });

for (const appt of todaysBookings) {
  const patient = await patients.findById(appt.patientId);
  console.log(appt.startsAt.toISOString(), patient?.fullName, patient?.allergies.join(", "));
}

const first = todaysBookings[0];
if (first) {
  await appointments.update({ ...first, status: "checked_in" });
}
```

Table and column names come only from the metadata, never from callers, so they are safe to place in SQL text; values always travel as bound parameters. The converter is skipped for `NULL` so that nullable columns such as `email` round-trip as `null`.

## When to use

- You have many classes with regular, field-for-field mappings, and the hand-written mappers are mostly the same code with different names.
- Column lists keep drifting between `SELECT`, `INSERT`, `UPDATE`, and load code, causing data loss bugs.
- Other tools need the same mapping facts: migrations, schema diff checks, query builders that accept domain field names, audit logging, or admin screens.
- You are building or extending a persistence framework, where metadata is the only sensible way to support classes you have not seen yet.
- You want the mapping to be reviewable as a compact declaration next to the domain type, instead of spread over several methods.

## When to not use

- You have a handful of entities. Three explicit mappers are easier to read and debug than a generic engine plus metadata.
- Most mappings are irregular: computed values, multi-table writes, stored procedures, or legacy schemas with odd encodings. The metadata grows escape hatches until it is code written in a worse language.
- You already use an ORM. Its metadata system is this pattern; write annotations or model configuration rather than building your own.
- Your team prefers explicit SQL for performance and visibility on every query. A query builder or plain SQL with typed results may suit you better than a mapping layer.
- The domain model is simple and the database is the model. [Active Record](../active-record/) with [Convention over Configuration](../convention-over-configuration/) can infer most of the mapping from names and needs almost no metadata.

## Trade-offs

| Pros | Cons |
| --- | --- |
| Removes repetitive mapping code; one engine serves every class | The generic engine is harder to read, debug, and step through than plain code |
| Column lists are derived from one source, so they cannot drift | Irregular mappings need escape hatches that complicate the metadata |
| Metadata can drive other tools: migrations, validation, query translation | Mistakes in metadata surface at run time (unless typed or generated) |
| Adding an entity is a declaration, not a class | Reflective interpretation adds per-row overhead on hot paths |
| Query code can use domain field names and translate them to columns | Annotations on domain classes couple the domain to the persistence framework |
| Mappings are compact and easy to review | The engine itself is a framework you now maintain |

The central tension is between explicit code and generic machinery. Hand-written mappers are obvious: you can read exactly what SQL runs and why. Metadata Mapping trades that obviousness for consistency and leverage, since every class is mapped the same way by the same tested engine. The trade pays off when the number of mapped classes is large and their mappings are regular, which is why every serious ORM is built on it. It does not pay off for a few classes, or for mappings so irregular that the metadata needs a scripting language of its own. Typed metadata, as in the example, recovers some of the safety that plain configuration files lose.

## Implementation notes

- **Choose where the metadata lives.** Separate files (XML, YAML, JSON) keep domain classes clean but drift from the code. Annotations or decorators sit next to the fields and are easy to keep current, at the cost of persistence concerns in the domain. A typed data structure, as above, keeps the domain clean and lets the compiler check coverage.
- **Prefer typed metadata in TypeScript.** Mapped types such as `{ [K in keyof T]-?: FieldSpec<T[K]> }` make a missing or misspelled field a compile error and tie each converter's type to its field.
- **Validate at startup.** Compare the metadata with the live schema (for example, via the database's information schema) when the application boots or in a test, so a renamed column fails fast instead of on the first request.
- **Decide between interpreting and generating.** Interpreting is simpler to build and change. Generating code (as some TypeScript ORMs and query builders do from a schema file) gives readable, fast, statically typed code, but you must regenerate after every change.
- **Cache derived artifacts.** Build column lists and SQL strings once per entity, as the constructor above does, not once per call.
- **Keep an escape hatch.** Allow a custom converter, a raw SQL override, or a hand-written mapper for the few classes that do not fit. Do not grow the metadata language to cover everything.
- **Map inheritance explicitly.** Metadata is where you declare [Class Table Inheritance](../class-table-inheritance/), [Single Table Inheritance](../single-table-inheritance/), or [Concrete Table Inheritance](../concrete-table-inheritance/) for a hierarchy, along with the discriminator column.
- **Reuse the metadata for queries.** A [Query Object](../query-object/) can accept domain field names and use the metadata to translate them into columns, so callers never write column names.

## Known uses

- Hibernate maps classes using Jakarta Persistence annotations or XML mapping files, interpreted at run time.
- Entity Framework Core builds its model from conventions, data annotation attributes, and fluent configuration in `OnModelCreating`.
- SQLAlchemy's declarative mapping describes tables and columns as class attributes, which the ORM reads to build its mapper configuration.
- TypeORM and MikroORM describe entities with TypeScript decorators that record column metadata for the ORM to read.
- Prisma takes the code generation route: a schema file describes the models, and a generator emits a typed client.

## Related patterns

- [Data Mapper](../data-mapper/): Metadata Mapping is the usual way to implement a data mapper generically rather than one hand-written class per entity.
- [Query Object](../query-object/): uses the metadata to translate domain field names into column names when building SQL.
- [Repository](../repository/): sits above a metadata-driven mapper and gives the domain a collection-like interface.
- [Identity Field](../identity-field/): the metadata records which field is the identity and how it is generated.
- [Convention over Configuration](../convention-over-configuration/): infers most mapping metadata from names, so you only declare the exceptions.
- [Class Table Inheritance](../class-table-inheritance/): one of the inheritance strategies that metadata typically selects.
- [Interpreter](../interpreter/): a reflective metadata mapper is an interpreter for a small mapping language.

## References and further reading

- Martin Fowler, *Patterns of Enterprise Application Architecture*, Addison-Wesley, 2002. The original catalog entry, discussing reflective programs versus code generation. <https://martinfowler.com/books/eaa.html>
- Martin Fowler, "Metadata Mapping", Catalog of Patterns of Enterprise Application Architecture. <https://martinfowler.com/eaaCatalog/metadataMapping.html>
- Microsoft, "Creating and Configuring a Model", Entity Framework Core documentation. <https://learn.microsoft.com/en-us/ef/core/modeling/>
- Jakarta EE, "Jakarta Persistence" specification. Defines the standard mapping annotations and XML descriptors. <https://jakarta.ee/specifications/persistence/>
- Hibernate ORM User Guide. <https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- SQLAlchemy documentation, "Table Configuration with Declarative". <https://docs.sqlalchemy.org/en/20/orm/declarative_tables.html>
- TypeScript Handbook, "Decorators". <https://www.typescriptlang.org/docs/handbook/decorators.html>
- Prisma documentation, "Prisma schema overview". <https://www.prisma.io/docs/orm/prisma-schema/overview>
- Wikipedia, "Object-relational mapping". <https://en.wikipedia.org/wiki/Object%E2%80%93relational_mapping>
