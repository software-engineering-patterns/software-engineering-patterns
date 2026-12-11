---
title: 元数据映射
slug: 元数据映射
category: enterprise-application
kind: pattern
summary: 把对象字段与数据库列之间的对应关系描述为数据，并让一个通用映射器读取这份描述，而不是为每一个类手写映射代码。
aliases:
  - 映射元数据
  - 声明式映射
  - Mapping Metadata
  - Declarative Mapping
tags:
  - object-relational-mapping
  - persistence
  - metaprogramming
  - configuration
related:
  - 数据映射器
  - 查询对象
  - 仓储
  - 标识字段
  - 约定优于配置
  - 类表继承
  - 解释器模式
---
# 元数据映射

## 概要

元数据映射把一个对象关系映射的细节（例如一个类住在哪一张数据表中、每一个字段映射到哪一个列）保存在一份声明式的描述中，而不是保存在手写的代码中。单个通用映射器读取这份描述来构建 SQL，并把数据行转换为对象、再转换回去。这份描述可以来自配置文件、代码中的注解或装饰器，或者一个普通的数据结构，并且它可以在运行时被解释，也可以被用来预先生成代码。

## 别名

映射元数据（mapping metadata）、声明式映射（declarative mapping）。在实践中，它以承载它的那些机制的名字出现：Hibernate 映射文件、Jakarta Persistence 注解、Entity Framework Core 的流式模型配置，以及 TypeScript ORM 中的装饰器。

## 意图

通过把对应关系作为数据表达一次，并以通用的方式一次性地实现复制、查询构建和类型转换，去除那些在对象与数据行之间复制每一个字段的重复的、容易出错的代码。

## 问题

你在构建一个带有手写[数据映射器](../数据映射器/)层的诊所排班系统。`AppointmentMapper` 有一条列出了十一个列的 `SELECT`、一条列出了同样十一个列的 `INSERT`、一条列出了其中十个列的 `UPDATE`，以及一个从数据行复制十一个字段的 `load` 方法，它把 `starts_at` 从一个字符串转换为一个 `Date`，把 `status` 从一个文本代码转换为一个联合类型。`PatientMapper`、`ClinicianMapper`、`RoomMapper` 和 `InvoiceMapper` 是同样的形态，只是名字不同。

然后有人给预约增加了 `telehealth_url`。他们把它加到了 `SELECT` 和 `load` 中，却忘了 `UPDATE`，于是在两个星期里，每一个被改期的预约都悄无声息地丢掉了它的视频链接。要发现这个问题，代码审查需要用肉眼比较五个列名列表。

这些代码并不难，只是乏味，而乏味恰恰滋生了这类缺陷。每一个映射器都在重复同样的算法。只有名字和转换不同，而那些是事实，不是逻辑。

## 背景与制约因素

- **映射代码是高度重复的。** 同样的算法（列出列、绑定参数、转换类型、构造对象）每个类出现一次。
- **重复会导致偏离。** `SELECT`、`INSERT`、`UPDATE` 和 `load` 中的列清单必须保持一致，而没有任何东西强制它们这样做。
- **映射是其他工具也想要的信息。** 迁移、模式校验、查询构建器和管理界面都需要知道同样的数据表名和列名。
- **通用的代码更难阅读和调试。** 一条穿过一个反射引擎的堆栈跟踪，比一条穿过 `AppointmentMapper.load` 的堆栈跟踪说明得更少。
- **并不是每一个映射都是规则的。** 有些字段需要自定义的转换、计算列或者连接，而一份简单的描述无法表达它们。
- **在热点路径上性能很重要。** 与直线式的代码相比，在每一行上解释元数据是有代价的。

## 解决方案

把映射描述为数据。对于每一个类，记录数据表名、哪一个字段是身份，以及每一个字段的列名和数据库表示与领域表示之间的任何转换。然后编写一个通用映射器，给定一个类的元数据，它就能构建列清单，生成 `SELECT`、`INSERT` 和 `UPDATE` 语句，在查询中把字段名翻译为列名，并把数据行加载为对象。

使用元数据有两种方式：

- **反射式（解释式）映射**：通用映射器在运行时读取元数据，并使用[反射](https://en.wikipedia.org/wiki/Reflective_programming)或动态属性访问来移动值。它很灵活，并且不需要构建步骤。
- **代码生成**：一个工具读取元数据，并以源代码的形式产出普通的映射器类，你像手写的代码一样编译和运行它们。它很快，并且易于单步调试，代价是一个构建步骤以及需要管理的生成文件。

参与者有：

- **映射元数据**：对数据表、列、身份和转换的描述。它可以住在一个单独的文件中、领域类上的注解或装饰器中，或者一个有类型的数据结构中。
- **通用映射器**：为任何被映射的类解释元数据以执行数据库操作的代码。
- **类型转换器**：在列值与领域值（日期、枚举、金额、JSON）之间进行转换的小对象。
- **领域类**：理想情况下对数据库一无所知，除了你选择放在它们上面的任何注解。

## 结构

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

每一个领域类型有一个 `EntityMap`，它命名了数据表、键，以及每一个字段的一个 `FieldSpec`。`MetadataMapper` 只编写一次。当被要求加载时，它从元数据构建列清单，运行查询，并遍历字段规格，把每一个值复制并转换到一个新对象中。当被要求保存时，它以相反的方向遍历同样的规格。因为 `SELECT`、`INSERT` 和 `UPDATE` 全都来自同一个清单，它们不可能相互偏离。

## 示例

从领域类型和几个可复用的转换器开始：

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

元数据是普通的、有类型的数据。映射类型 `FieldMap<T>` 要求为 `T` 的每一个属性都提供一个条目，所以给 `Appointment` 增加 `telehealthUrl` 却不映射它，会是一个编译错误，而不是一次悄无声息的数据丢失。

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

一个通用映射器服务于每一个实体。它在运行时解释元数据：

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

对每一个被映射的类型，用法都是一样的，而增加第六个实体意味着编写元数据，而不是编写一个映射器：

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

数据表名和列名只来自元数据，从不来自调用者，所以把它们放进 SQL 文本是安全的；值总是以绑定参数的形式传递。对于 `NULL` 会跳过转换器，使诸如 `email` 之类的可空列能以 `null` 完成往返。

## 何时使用

- 你有许多带有规则的、逐字段的映射的类，而手写的映射器大多是名字不同的同样代码。
- 列清单不断地在 `SELECT`、`INSERT`、`UPDATE` 和加载代码之间发生偏离，造成数据丢失的缺陷。
- 其他工具需要同样的映射事实：迁移、模式差异检查、接受领域字段名的查询构建器、审计日志或者管理界面。
- 你在构建或扩展一个持久化框架，在那里，元数据是支持你尚未见过的类的唯一合理方式。
- 你希望映射可以作为领域类型旁边的一份紧凑声明被审查，而不是分散在好几个方法中。

## 何时不使用

- 你只有少数几个实体。三个显式的映射器比一个通用引擎加上元数据更容易阅读和调试。
- 大多数映射都是不规则的：计算值、多表写入、存储过程，或者带有古怪编码的遗留模式。元数据会长出一个又一个逃生舱口，直到它变成了用一门更糟糕的语言编写的代码。
- 你已经在使用一个 ORM。它的元数据系统就是这个模式；编写注解或模型配置，而不是构建你自己的。
- 你的团队为了性能以及每一个查询的可见性而偏爱显式的 SQL。一个查询构建器或者带有类型化结果的普通 SQL 可能比一个映射层更适合你。
- 领域模型很简单，而数据库就是模型。带有[约定优于配置](../约定优于配置/)的[活动记录](../活动记录/)可以从名字推断出大部分映射，几乎不需要元数据。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 去除了重复的映射代码；一个引擎服务于每一个类 | 通用引擎比普通代码更难阅读、调试和单步跟踪 |
| 列清单派生自单一的来源，所以它们不可能偏离 | 不规则的映射需要逃生舱口，这让元数据变得复杂 |
| 元数据可以驱动其他工具：迁移、校验、查询翻译 | 元数据中的错误会在运行时才暴露出来（除非它是有类型的或生成的） |
| 增加一个实体只是一份声明，而不是一个类 | 反射式解释在热点路径上增加了每一行的开销 |
| 查询代码可以使用领域字段名，并把它们翻译为列 | 领域类上的注解把领域与持久化框架耦合在一起 |
| 映射很紧凑，并且易于审查 | 引擎本身就是一个你现在需要维护的框架 |

核心矛盾在于显式的代码与通用的机制之间。手写的映射器是一目了然的：你可以准确地读出运行的是什么 SQL 以及为什么。元数据映射用这种一目了然换来了一致性和杠杆作用，因为每一个类都由同一个经过测试的引擎以同样的方式进行映射。当被映射的类数量很多、并且它们的映射是规则的时，这种交换就会得到回报，这也是为什么每一个严肃的 ORM 都建立在它之上。对于少数几个类，或者对于不规则到元数据需要一门它自己的脚本语言的映射，它就得不到回报。有类型的元数据，就像示例中那样，挽回了一些普通配置文件所失去的安全性。

## 实现要点

- **选择元数据住在哪里。** 单独的文件（XML、YAML、JSON）让领域类保持干净，但会与代码发生偏离。注解或装饰器位于字段旁边，很容易保持最新，代价是领域中出现了持久化关注点。一个有类型的数据结构，就像上面那样，让领域保持干净，并让编译器检查覆盖情况。
- **在 TypeScript 中偏爱有类型的元数据。** 诸如 `{ [K in keyof T]-?: FieldSpec<T[K]> }` 之类的映射类型，让一个缺失或拼错的字段成为一个编译错误，并把每一个转换器的类型与它的字段绑定在一起。
- **在启动时进行校验。** 在应用程序启动时或者在一个测试中，把元数据与实际的模式进行比较（例如，通过数据库的信息模式），使一个被重命名的列能快速失败，而不是在第一个请求时才失败。
- **在解释与生成之间作出决定。** 解释在构建和修改上更简单。生成代码（就像一些 TypeScript ORM 和查询构建器从一个模式文件中所做的那样）能给出可读的、快速的、静态类型的代码，但你必须在每一次修改之后重新生成。
- **缓存派生出来的产物。** 为每一个实体构建一次列清单和 SQL 字符串，就像上面的构造函数所做的那样，而不是每一次调用构建一次。
- **保留一个逃生舱口。** 为少数几个不适合的类，允许一个自定义转换器、一个原始 SQL 覆盖或者一个手写的映射器。不要让元数据语言膨胀到覆盖一切。
- **显式地映射继承。** 元数据是你为一个层次结构声明[类表继承](../类表继承/)、[单表继承](../单表继承/)或[具体表继承](../具体表继承/)以及鉴别器列的地方。
- **把元数据复用于查询。** 一个[查询对象](../查询对象/)可以接受领域字段名，并使用元数据把它们翻译为列，使调用者永远不必编写列名。

## 已知应用

- Hibernate 使用 Jakarta Persistence 注解或 XML 映射文件来映射类，并在运行时解释它们。
- Entity Framework Core 从约定、数据注解特性以及 `OnModelCreating` 中的流式配置构建它的模型。
- SQLAlchemy 的声明式映射把数据表和列描述为类属性，ORM 读取它们来构建它的映射器配置。
- TypeORM 和 MikroORM 用 TypeScript 装饰器来描述实体，这些装饰器记录了供 ORM 读取的列元数据。
- Prisma 走的是代码生成的路线：一个模式文件描述模型，而一个生成器产出一个有类型的客户端。

## 相关模式

- [数据映射器](../数据映射器/)：元数据映射是以通用的方式（而不是每个实体一个手写的类）实现一个数据映射器的常见方式。
- [查询对象](../查询对象/)：在构建 SQL 时使用元数据把领域字段名翻译为列名。
- [仓储](../仓储/)：位于一个元数据驱动的映射器之上，并给领域一个类似集合的接口。
- [标识字段](../标识字段/)：元数据记录了哪一个字段是身份以及它如何生成。
- [约定优于配置](../约定优于配置/)：从名字推断出大部分映射元数据，所以你只需声明例外情况。
- [类表继承](../类表继承/)：元数据通常会选择的继承策略之一。
- [解释器模式](../解释器模式/)：一个反射式的元数据映射器就是一门小型映射语言的解释器。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。最初的目录条目，讨论了反射式程序与代码生成。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Metadata Mapping”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/metadataMapping.html>
- Microsoft，“Creating and Configuring a Model”，Entity Framework Core 文档。<https://learn.microsoft.com/en-us/ef/core/modeling/>
- Jakarta EE，“Jakarta Persistence”规范。定义了标准的映射注解和 XML 描述符。<https://jakarta.ee/specifications/persistence/>
- Hibernate ORM 用户指南。<https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- SQLAlchemy 文档，“Table Configuration with Declarative”。<https://docs.sqlalchemy.org/en/20/orm/declarative_tables.html>
- TypeScript 手册，“Decorators”。<https://www.typescriptlang.org/docs/handbook/decorators.html>
- Prisma 文档，“Prisma schema overview”。<https://www.prisma.io/docs/orm/prisma-schema/overview>
- Wikipedia，“Object-relational mapping”。<https://en.wikipedia.org/wiki/Object%E2%80%93relational_mapping>
