---
title: 序列化大对象
slug: 序列化大对象
category: enterprise-application
kind: pattern
summary: 通过把一个对象图序列化为单个大对象（文本或二进制），并存储在所有者数据行的一个列中，来保存这个对象图。
aliases:
  - 序列化大对象
  - JSON 列
  - 文档列
  - Serialized Large Object
  - JSON Column
  - Document Column
tags:
  - object-relational-mapping
  - persistence
  - serialization
  - relational-databases
related:
  - 嵌入值
  - 依赖映射
  - 外键映射
  - 实体-属性-值模型
  - 多语言持久化
  - 值对象
  - 扩展与收缩
  - 数据映射器
---
# 序列化大对象

## 概要

序列化大对象把一整簇对象存储在一个数据库列中。映射器不是把一个嵌套的结构分散到许多张数据表中，而是把它[序列化](https://en.wikipedia.org/wiki/Serialization)为单个大对象（LOB），要么是二进制的（[BLOB](https://en.wikipedia.org/wiki/Binary_large_object)），要么是文本的（[CLOB](https://en.wikipedia.org/wiki/Character_large_object)，或者如今通常是一个 JSON 列），并在加载时把它反序列化。你放弃了用普通 SQL 在结构内部进行查询的能力，换来了一个简单得多的模式和映射器。

## 别名

序列化大对象（Serialized Large Object）。在现代关系数据库中，常见的形式是一个 JSON 列（PostgreSQL 中的 `jsonb`，MySQL 中的 `JSON`），有时也被称为文档列。

## 意图

持久化一个复杂的、深度嵌套的或不规则的对象图，而应用程序总是把它作为一个单位来读取和写入，无需把它的每一个类都映射到数据表。

## 问题

一款商业智能产品让每一位用户都能构建仪表盘。一个仪表盘有若干行；每一行有若干面板；每一个面板有一个类型（图表、表格、KPI 磁贴、文本注释）以及特定于类型的设置：一个图表有一个指标、一个分组、一个时间窗口以及一个系列颜色的列表；一个文本注释有 Markdown；一个 KPI 磁贴有阈值。面板可以包含嵌套的标签组，里面还有更多的面板。产品经理每隔几周就会增加一种新的面板类型。

把这些映射到数据表中是一件苦差事。你需要 `dashboard_rows`、`dashboard_panels`、一种存储特定于类型的设置的方式（为每一种面板类型做一个继承映射，或者一张由可空列组成的稀疏表）、一个用于嵌套标签组的自引用外键、到处都有的排序列，以及每一种新面板类型的一次迁移。加载一个仪表盘需要六七次查询或者一次大型连接，而保存它意味着要比较一棵树的差异。

与此同时，应用程序从不向数据库询问任何关于面板的问题。没有人会运行“找出所有红色阈值高于 90 的 KPI 磁贴”。仅有的操作是“加载仪表盘 42”和“保存仪表盘 42”。所有那些关系结构什么也换不来。

## 背景与制约因素

- **这个结构是一棵由一个实体所拥有的树或图。** 它的组成部分在所有者之外没有生命。
- **这个结构是不规则的，并且经常变化。** 不同的节点类型携带不同的字段，而新的类型会定期出现。
- **它作为一个整体被读取和写入。** 没有任何查询、报表或连接需要查看它的内部。
- **模式迁移代价高昂。** 对一个每节点一张表的映射的每一次修改都会触及数据库模式，而且常常是在生产环境中。
- **不透明的数据很难处理。** 默认情况下，LOB 内部的数据无法被约束、索引或连接，而临时的分析也会变得更困难。
- **序列化的格式比代码活得更久。** 由去年的代码写入的数据，必须仍然能够用今年的类加载。

## 解决方案

选择一个拥有自己的数据表和身份的所有者实体。给那张数据表增加单个 LOB 列。在保存时，所有者的映射器把从属的对象图序列化到那个列中；在加载时，它读取这个列并重建对象图。

优先选择一种你能控制的文本格式（通常是 JSON），而不是一门语言原生的二进制序列化。文本在调试时是可读的，能在语言和库的升级中幸存下来，并且可以被理解它的数据库进行部分查询。原生的二进制格式（Java 序列化、.NET `BinaryFormatter`、Python `pickle`）把存储的数据与类的布局捆绑在一起，在类被重命名时就会失效，并且在好几种情况下，从不可信的来源反序列化它们是危险的。

在序列化的数据中写入一个显式的模式版本，并在读取旧版本时对它们进行升级。这给了你一条无需触及数据库模式的迁移路径。

把任何会被其他对象引用的东西都放在 LOB 之外。如果一个面板引用了一个其他仪表盘也在使用的已保存的指标定义，就在 LOB 中存储这个指标的 ID，而不是指标的一份副本。否则你会得到逐渐失去同步的重复数据，而 LOB 内部的一个对象永远无法成为一个外键的目标。

参与者：

- **所有者**（`Dashboard`），一个存储在一个普通数据行中的实体，带有它自己的键以及任何你需要按其查询的列。
- **序列化的对象图**（行、面板、设置），没有任何持久化代码的普通数据。
- **所有者的映射器**，它负责序列化、反序列化、校验和版本升级。

## 结构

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

所有者的那些可查询的事实（所有者、标题、更新时间）住在普通的列中，因为应用程序要按照它们来列出和过滤仪表盘。布局节点之下的一切都是一个列中的一个 JSON 值。映射器是唯一知道版本的地方。

## 示例

布局是面板类型的一个可辨识联合。映射器在加载时校验结构，并把以扁平面板列表进行存储的第 1 版布局升级为把面板分组为行的第 2 版。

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

在每一次保存时重写整个列正是要点所在：映射器从不比较树的差异。第 1 版布局在读取时在内存中被升级，并在下一次仪表盘被保存时作为第 2 版写回去，所以旧数据是延迟地迁移的。`updated_at` 检查让并发的编辑大声地失败，而不是让一位用户悄无声息地覆盖另一位用户的布局。而 `metricIds()` 展示了那条交叉引用规则的实际运作：指标是共享的，所以 LOB 只存储它们的 ID。

## 何时使用

- 一个结构由单个实体所拥有，并且总是随它一起被加载和保存：仪表盘布局、表单定义、工作流图、用户偏好、定价规则树。
- 这个结构是不规则的或多态的，而一个每节点一张表的映射会需要许多张稀疏的数据表。
- 形态的演进速度快于你愿意进行模式迁移的速度。
- 你需要一个不可变的快照，例如结账时确切的购物车内容和价格明细，为了审计而保留，并且从不被编辑。
- 数据库提供了一个 JSON 类型，所以如果某个字段变得重要了，你以后仍然可以增加有针对性的索引或约束。

## 何时不使用

- 你需要经常对结构内部的字段进行查询、连接或聚合。把这些字段映射到列（[嵌入值](../嵌入值/)）或数据表（[依赖映射](../依赖映射/)）。
- 其他实体需要引用这个结构的某些部分。没有任何东西能够持有一个指向大对象内部的外键；使用[外键映射](../外键映射/)。
- 这个结构包含共享的、必须保持一致的数据，例如客户名称或商品价格。许多 LOB 中的副本会逐渐分道扬镳。
- 好几位用户同时编辑同一个结构的不同部分。重写整个列会把每一次编辑都变成一次潜在的冲突。
- 你求助于它是为了避免为核心业务数据设计一个模式。这条路通常会导致与[实体-属性-值模型](../实体-属性-值模型/)相同的问题：弱类型、没有完整性，以及痛苦的报表制作。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 一个列取代了许多张数据表；映射器只有几行代码。 | 没有特定于数据库的 JSON 运算符，普通 SQL 就无法看到其内部。 |
| 加载和保存一个完整的对象图只需一次读取和一次写入。 | LOB 内部没有外键，没有检查约束，也几乎没有类型检查。 |
| 不规则和多态的结构自然地契合。 | 每一次保存都会重写整个值，即使只修改了一个字段。 |
| 形态的变化需要的是代码，而不是模式迁移。 | 旧的序列化数据必须永远由代码来升级，或者进行批量迁移。 |
| 易于作为一个不可变的文档进行快照和版本管理。 | 复制到 LOB 中的共享数据会变得过时；LOB 内部的身份会丢失。 |

核心矛盾在于灵活性与数据库的保证之间。序列化大对象把结构从模式中移出，移入应用代码，这让变化变得廉价、加载变得快速，同时也让数据库对列内部的一切都视而不见。对于只有拥有它的应用程序才会读取的数据来说，这种视而不见是没有问题的。当报表、其他服务或完整性规则需要查看其内部时，它就变成了一种严重的代价，所以要谨慎地选择边界，并把可查询的事实保存在 LOB 旁边的真实列中。

## 实现要点

- **优先选择 JSON 或另一种有文档记录的格式**，而不是原生的对象序列化。语言原生的二进制格式会在类发生变化时失效，并且可能是一种安全风险；OWASP 对反序列化不可信的数据提出了警告。
- **为每一个文档标注版本。** 一个 `version` 字段以及每个版本一个的升级函数代价很小，却能让你以后免于猜测。把延迟升级与偶尔的批量重写结合起来，使旧版本最终消失，这很像针对列的[扩展与收缩](../扩展与收缩/)。
- **在读取时进行校验。** 把存储的 JSON 当作不可信的输入；一个模式校验器或类型守卫能及早地捕获损坏的或被手工编辑过的数据行。
- **当查询出现时提升字段。** 如果一个字段开始出现在 `WHERE` 子句中，就把它复制到一个真正的列中（或者在支持它的数据库中复制到一个生成列中），并为它建立索引。
- **注意大小。** 数据库会把大型值存储在行外（PostgreSQL 称之为 TOAST），这会让非常大的 LOB 读取和更新起来更慢。让文档保持在千字节级别，而不是兆字节级别。
- **有意识地使用数据库的 JSON 支持。** `jsonb` 的索引和运算符可以挽救偶尔的查询，但如果你严重地依赖它们，一个文档数据库可能会更合适；参见[多语言持久化](../多语言持久化/)。

## 已知应用

- PostgreSQL 的 `json` 和 `jsonb` 类型、MySQL 的 `JSON` 类型以及 SQLite 的 JSON 函数被广泛地用于在关系数据行中保存序列化的对象图。
- Ruby on Rails 的 Active Record 的 `serialize` 和 `store` 方法把哈希和对象持久化到单个文本列或 JSON 列中。
- 从第 7 版开始，Entity Framework Core 可以用 `ToJson` 把从属类型映射到一个 JSON 列。
- Hibernate 6 支持用 `@JdbcTypeCode(SqlTypes.JSON)` 把可嵌入类型和集合类型映射到 JSON 列。

## 相关模式

- [嵌入值](../嵌入值/)：把一个小型值展平为有类型的列；当你需要查询这些字段时使用它。
- [依赖映射](../依赖映射/)：把被拥有的子对象映射到它们自己的数据表，以更多的映射代码为代价保持它们的可查询性。
- [外键映射](../外键映射/)：任何其他实体必须引用的东西都需要它。
- [值对象](../值对象/)：当序列化的对象图的组成部分是不可变的值时，它们最容易处理。
- [实体-属性-值模型](../实体-属性-值模型/)：另一种逃离固定模式的方式，有着不同的、并且常常更糟的权衡。
- [多语言持久化](../多语言持久化/)：当你的大部分数据都是文档形态时，一个文档存储可能是一个更好的归宿。
- [扩展与收缩](../扩展与收缩/)：LOB 内部的版本升级所效仿的模式迁移纪律。
- [数据映射器](../数据映射器/)：所有者的映射器执行序列化。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。这个模式的出处。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Serialized LOB”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/serializedLOB.html>
- Martin Fowler，“EmbeddedDocument”，martinfowler.com bliki。关于处理在一个应用程序中传递的 JSON 文档。<https://martinfowler.com/bliki/EmbeddedDocument.html>
- PostgreSQL 文档，“JSON Types”。<https://www.postgresql.org/docs/current/datatype-json.html>
- PostgreSQL 文档，“TOAST”。<https://www.postgresql.org/docs/current/storage-toast.html>
- Ruby on Rails API，“ActiveRecord::AttributeMethods::Serialization::ClassMethods”。<https://api.rubyonrails.org/classes/ActiveRecord/AttributeMethods/Serialization/ClassMethods.html>
- OWASP，“Deserialization Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/Deserialization_Cheat_Sheet.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。第 4 章讨论了编码格式和模式演进。
- Wikipedia，“Serialization”。<https://en.wikipedia.org/wiki/Serialization>
