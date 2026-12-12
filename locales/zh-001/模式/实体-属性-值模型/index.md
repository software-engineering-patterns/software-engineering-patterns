---
title: 实体-属性-值模型
slug: 实体-属性-值模型
category: data
kind: pattern
summary: 把稀疏的、开放式的属性存储为（实体，属性，值）的行，而不是存储为列，以查询的简单性和完整性为代价换取模式的灵活性。
aliases:
  - EAV
  - 开放模式
  - 垂直数据库模型
  - 对象-属性-值模型
  - Open schema
  - Vertical database model
  - Object-attribute-value model
tags:
  - relational-databases
  - schema-design
  - sparse-data
  - metadata-driven
related:
  - 序列化大对象
  - 单表继承
  - 类表继承
  - 具体表继承
  - 多语言持久化
  - 反规范化
---
# 实体-属性-值模型

## 概要

实体-属性-值（EAV）模型把数据存储为由三个部分组成的窄行：哪个实体、哪个属性，以及什么值。添加一个新的属性意味着向一张元数据表中插入一行，而不是修改一张表。它适用于稀疏的、快速变化的、用户定义的属性，并且它以被误用而闻名：作为一种通用的模式，它放弃了类型、约束和简单的查询，这就是为什么 Bill Karwin 把它列入了他的 SQL 反模式之中。

## 别名

EAV、开放模式（open schema）、垂直数据库模型（vertical database model）、对象-属性-值模型（object-attribute-value model），以及在临床系统中对观察结果的“行建模”。一种带有类和关系元数据的变体被称为 EAV/CR。

## 意图

通过把属性定义从模式中移到数据之中，同时保留足够的元数据（类型、允许的值、必填标志）来验证和呈现那些属性，让一个关系型数据库能够持有其属性集合庞大、稀疏并在运行时定义的实体。

## 问题

你运营着一个在线交易市场。一台笔记本电脑有屏幕尺寸、内存、CPU 和电池续航时间。一件 T 恤有尺码、颜色、面料和版型。一辆自行车有车架尺寸、车轮直径和变速档数。品类经理每周都会添加新的品类，并希望添加属性（显示器的“刷新率”、鞋子的“纯素皮革”），而无需等待一次数据库迁移和一次部署。

显而易见的关系型设计，即在一张 `product` 表上每个属性一列，最终会有数百列，对于任何一个给定的行，几乎所有的列都是空值。每个品类一张表更干净，但意味着每当一位品类经理有了一个想法时就要进行一次迁移，而跨品类的搜索会变成在几十张表之上的一次合并。临床系统在更大的规模上面临着同样的形态：可能的化验和观察项目有数万种，而任何一次患者就诊只记录其中的少数几项。

你需要存储模式事先并不知道的属性，并且仍然让人们能够按“内存至少 16 GB”来过滤商品。

## 背景与制约因素

- **稀疏性。** 可能的属性空间很大；每一个实体只使用一个小的子集。一张每个属性一列的表大部分都是[空值](https://en.wikipedia.org/wiki/Null_(SQL))。
- **变化频率。** 新的属性经常出现，由领域专家而不是开发者来定义。
- **关系型基础设施。** 系统的其余部分（订单、库存、报表）存在于一个带有事务的关系型数据库之中，而你希望商品数据也在那里。
- **完整性。** 你仍然想要类型、必填字段和允许的值，而一个列定义本来会免费地给你这些。
- **查询代价。** 重建一个实体，或者在好几个属性上进行过滤，需要把行重新透视为列。
- **报表。** 分析人员和商业智能工具期望每个属性一列。

## 解决方案

把数据拆分为三种表：

- **实体表。** 每一个事物（商品、患者就诊）一行，把每一个实体都有的属性作为普通的列：标识符、品类、创建日期。
- **属性表（元数据）。** 每一个属性定义一行：代码、标签、数据类型、单位、允许的值、它是否是必填的，以及它适用于哪个品类。
- **值表。** 每一个有值的实体和属性一行：实体 id、属性 id，以及值。

值是困难的部分。一个单一的 `TEXT` 列会丢失类型，并让 `ORDER BY` 和范围过滤出错。通常的修复方法是每种数据类型一个带类型的列（`value_text`、`value_number`、`value_date`、`value_boolean`），并带有一个检查，确保恰好有一个被设置，或者每种数据类型一张值表。

应用程序永远不让用户编写任意的属性名称；每一个值都引用一个已定义的属性，而应用程序根据属性的元数据验证值。这种元数据驱动的方法，正是一个有纪律的 EAV 设计（就像 Prakash Nadkarni 及其同事所描述的临床系统中那样）与 Karwin 所警告的反模式之间的区别所在，在后者中，一张带有自由文本名称的 `(entity, attr_name, value)` 表悄无声息地取代了模式。

把 EAV 保留在边缘。每一个实体都有的属性，以及任何你经常在其上进行连接、过滤或聚合的东西，都应该属于真正的列。

## 结构

```mermaid
erDiagram
    CATEGORY ||--o{ PRODUCT : classifies
    CATEGORY ||--o{ ATTRIBUTE_DEFINITION : defines
    PRODUCT ||--o{ PRODUCT_ATTRIBUTE_VALUE : has
    ATTRIBUTE_DEFINITION ||--o{ PRODUCT_ATTRIBUTE_VALUE : types
    PRODUCT {
        uuid id PK
        text category_id FK
        text name
        int price_cents
    }
    ATTRIBUTE_DEFINITION {
        int id PK
        text category_id FK
        text code
        text data_type
        bool required
    }
    PRODUCT_ATTRIBUTE_VALUE {
        uuid product_id FK
        int attribute_id FK
        text value_text
        float value_number
        bool value_boolean
        date value_date
    }
```

`PRODUCT` 持有每一个商品都有的东西。`ATTRIBUTE_DEFINITION` 说明每一个品类可以使用哪些属性，以及每一个属性是什么类型。`PRODUCT_ATTRIBUTE_VALUE` 为每一个商品和属性持有一行，值位于与属性的类型相匹配的列中。值表的主键是 `(product_id, attribute_id)`，所以一个商品无法为一个属性持有两个值。

## 示例

PostgreSQL 中的模式：

```sql
CREATE TABLE attribute_definition (
  id          serial PRIMARY KEY,
  category_id text NOT NULL REFERENCES category(id),
  code        text NOT NULL,
  label       text NOT NULL,
  data_type   text NOT NULL CHECK (data_type IN ('string', 'number', 'boolean', 'date')),
  required    boolean NOT NULL DEFAULT false,
  allowed     text[],
  UNIQUE (category_id, code)
);

CREATE TABLE product_attribute_value (
  product_id    uuid NOT NULL REFERENCES product(id) ON DELETE CASCADE,
  attribute_id  int  NOT NULL REFERENCES attribute_definition(id),
  value_text    text,
  value_number  double precision,
  value_boolean boolean,
  value_date    date,
  PRIMARY KEY (product_id, attribute_id),
  CHECK (num_nonnulls(value_text, value_number, value_boolean, value_date) = 1)
);
CREATE INDEX ON product_attribute_value (attribute_id, value_number);
CREATE INDEX ON product_attribute_value (attribute_id, value_text);
```

应用层根据元数据进行验证、写入带类型的值、重新组装实体，并构建过滤查询。注意每一个过滤条件都会增加一次连接。

```typescript
type DataType = "string" | "number" | "boolean" | "date";
type AttributeValue = string | number | boolean | Date;

interface AttributeDefinition {
  id: number;
  code: string;
  label: string;
  dataType: DataType;
  required: boolean;
  allowed: string[] | null;
}

interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Db) => Promise<T>): Promise<T>;
}

const COLUMN: Record<DataType, string> = {
  string: "value_text",
  number: "value_number",
  boolean: "value_boolean",
  date: "value_date",
};

export class AttributeValidationError extends Error {}

export class ProductAttributeStore {
  constructor(private readonly db: Db) {}

  async definitions(categoryId: string): Promise<Map<string, AttributeDefinition>> {
    const rows = await this.db.query<AttributeDefinition>(
      `SELECT id, code, label, data_type AS "dataType", required, allowed
         FROM attribute_definition WHERE category_id = $1`,
      [categoryId],
    );
    return new Map(rows.map((d) => [d.code, d]));
  }

  async setAttributes(productId: string, categoryId: string, values: Record<string, AttributeValue>): Promise<void> {
    const defs = await this.definitions(categoryId);
    for (const def of defs.values()) {
      if (def.required && values[def.code] === undefined) {
        throw new AttributeValidationError(`${def.label} is required`);
      }
    }
    await this.db.transaction(async (tx) => {
      for (const [code, value] of Object.entries(values)) {
        const def = defs.get(code);
        if (!def) throw new AttributeValidationError(`Unknown attribute "${code}" for ${categoryId}`);
        checkType(def, value);
        const column = COLUMN[def.dataType];
        await tx.query(
          `INSERT INTO product_attribute_value (product_id, attribute_id, ${column})
           VALUES ($1, $2, $3)
           ON CONFLICT (product_id, attribute_id) DO UPDATE
             SET value_text = EXCLUDED.value_text, value_number = EXCLUDED.value_number,
                 value_boolean = EXCLUDED.value_boolean, value_date = EXCLUDED.value_date`,
          [productId, def.id, value],
        );
      }
    });
  }

  async getAttributes(productId: string): Promise<Record<string, AttributeValue>> {
    const rows = await this.db.query<{
      code: string;
      value_text: string | null;
      value_number: number | null;
      value_boolean: boolean | null;
      value_date: Date | null;
    }>(
      `SELECT d.code, v.value_text, v.value_number, v.value_boolean, v.value_date
         FROM product_attribute_value v
         JOIN attribute_definition d ON d.id = v.attribute_id
        WHERE v.product_id = $1`,
      [productId],
    );
    const result: Record<string, AttributeValue> = {};
    for (const r of rows) {
      result[r.code] = r.value_text ?? r.value_number ?? r.value_boolean ?? (r.value_date as Date);
    }
    return result;
  }

  /** Every filter becomes one more join against the value table. */
  async findProducts(
    categoryId: string,
    filters: { code: string; op: "=" | "<" | "<=" | ">" | ">="; value: AttributeValue }[],
  ): Promise<string[]> {
    const defs = await this.definitions(categoryId);
    const params: unknown[] = [categoryId];
    const joins = filters.map((f, i) => {
      const def = defs.get(f.code);
      if (!def) throw new AttributeValidationError(`Unknown attribute "${f.code}"`);
      checkType(def, f.value);
      params.push(def.id, f.value);
      const a = params.length - 1;
      return `JOIN product_attribute_value v${i}
                ON v${i}.product_id = p.id AND v${i}.attribute_id = $${a}
               AND v${i}.${COLUMN[def.dataType]} ${f.op} $${a + 1}`;
    });
    const rows = await this.db.query<{ id: string }>(
      `SELECT p.id FROM product p ${joins.join("\n")} WHERE p.category_id = $1`,
      params,
    );
    return rows.map((r) => r.id);
  }
}

function checkType(def: AttributeDefinition, value: AttributeValue): void {
  const ok =
    (def.dataType === "string" && typeof value === "string") ||
    (def.dataType === "number" && typeof value === "number" && Number.isFinite(value)) ||
    (def.dataType === "boolean" && typeof value === "boolean") ||
    (def.dataType === "date" && value instanceof Date);
  if (!ok) throw new AttributeValidationError(`${def.label} must be a ${def.dataType}`);
  if (def.allowed && !def.allowed.includes(String(value))) {
    throw new AttributeValidationError(`${def.label} must be one of ${def.allowed.join(", ")}`);
  }
}
```

在一个目录服务中使用它：

```typescript
declare const db: Db;
const attributes = new ProductAttributeStore(db);

await attributes.setAttributes("6f1c0e2a-8d4b-4c55-9a51-2d0c1b7e9f10", "laptops", {
  screen_inches: 14,
  ram_gb: 16,
  cpu_family: "arm",
  touchscreen: false,
});

const matches = await attributes.findProducts("laptops", [
  { code: "ram_gb", op: ">=", value: 16 },
  { code: "screen_inches", op: "<=", value: 14 },
]);
```

验证代码是 EAV 的代价变得可见之处：一个列类型、`NOT NULL` 和一个 `CHECK` 约束本来会强制执行的一切，现在都是应用程序逻辑，而任何绕过这个类的写入者都会绕过这些规则。过滤查询是另一个代价：两个过滤条件意味着针对同一张大表的两次连接，而十个过滤条件就意味着十次。

## 何时使用

- 属性集合庞大而稀疏，并且大多数实体只使用少数几个属性：跨越许多品类的商品规格、临床观察结果、实验室结果、传感器元数据。
- 定义新属性的是领域专家，而不是开发者，并且他们需要在不进行模式迁移的情况下做到这一点。
- 无论如何你都需要属性级别的元数据（标签、单位、允许的值、显示顺序）来驱动生成的表单和过滤器。
- 你需要按值的审计或历史，在那里每个值一行是时间戳和作者信息的一个自然的单位。
- 你的数据库缺少一个好的文档类型，或者法规要求属性是可以单独寻址和审计的行。

## 何时不使用

- 属性在设计时就是已知的，一年只变化几次。使用列和迁移；参见[版本化数据库迁移](../版本化数据库迁移/)。
- 变化遵循一个小的、稳定的子类型集合。使用[单表继承](../单表继承/)、[类表继承](../类表继承/)或[具体表继承](../具体表继承/)。
- 你的数据库有一个好的文档列类型，例如带有索引的 PostgreSQL `jsonb`。一个[序列化大对象](../序列化大对象/)或者一个在应用程序代码中带有模式的 JSON 列通常更简单、更快。
- 数据完整性规则比灵活性更重要：来自属性值的外键、跨实体的唯一性，或者跨属性的约束。
- 主要的工作负载是分析性的。为每一份报表透视 EAV 数据是缓慢而容易出错的；首先把它加载到一张宽表或一个[星型模式](../星型模式/)之中。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 无需模式变更即可添加新的属性 | 类型、`NOT NULL`、外键和 `CHECK` 约束都转移到了应用程序代码之中 |
| 存储与存在的值成正比，而不是与可能的属性成正比 | 读取一个实体意味着许多行；在 N 个属性上过滤意味着 N 次连接 |
| 元数据可以驱动表单、验证和搜索分面 | 查询很难编写、优化，也很难交给分析人员 |
| 按值的审计和历史可以自然地适应 | 对于一张混合了每一个属性的表，查询规划器的统计信息很差 |
| 可以在任何关系型数据库中工作 | 很容易滑入反模式：自由文本的属性名称、无类型的值、整个领域都在一张表中 |

核心矛盾在于模式的灵活性与模式免费给你的一切之间。一个列定义提供的每一个保证（一个类型、一个约束、一个有意义的索引、一个可读的查询）都必须在一个 EAV 设计中被手工重建，而每一个针对它编写查询的开发者都必须了解那些被重建的规则。当属性真正是数据、由业务在运行时定义和修改时，这个代价是值得付出的。为了避免编写迁移而付出它是不值得的。如今，一个带类型的 JSON 列常常是更好的折中方案，而 EAV 主要在按值的元数据、审计或可移植性很重要的地方才能赢得它的位置。

## 实现要点

- **使用带类型的值列，** 或者每种类型一张值表。一个单一的文本列会让数值比较和排序出错。
- **永远不要直接接受来自用户的属性名称。** 总是通过属性定义表、按 id 进行解析，就像示例所做的那样。
- **为你提供的过滤器建立索引：** `(attribute_id, value_number)` 和 `(attribute_id, value_text)` 让规划器可以快速地按一个属性值找到实体。
- **为读取进行透视。** 为列表页和分面搜索构建一个物化的宽视图，或者一个诸如 Elasticsearch 或 OpenSearch 之类的搜索索引，并把 EAV 保留为记录系统。
- **混合设计效果很好。** 常见的属性作为列，稀疏的属性放在 EAV 或 JSON 中。Magento 的目录就是这样做的，在实体表上有静态属性。
- **对元数据进行版本控制。** 修改一个属性的类型或允许的值需要对现有的值进行一次迁移，就像一次列变更一样。
- **像测试一个模式那样测试验证器。** 缺失的必填值、错误的类型、未知的代码，以及在允许列表之外的值。

## 已知应用

- Magento（Adobe Commerce）把目录和客户属性存储在按数据类型拆分的 EAV 表中。
- OpenMRS，这个开源的病历系统，把临床观察结果记录为概念和值的行。
- i2b2 临床研究平台把事实保存在一张以患者、概念和时间为键的中央观察表中。
- WordPress 把任意的文章和用户元数据存储在 `wp_postmeta` 和 `wp_usermeta` 这两张键值表中。

## 相关模式

- [序列化大对象](../序列化大对象/)：把灵活的属性存储为每个实体一个序列化的文档；如今的 JSON 列是它的继任者，也是 EAV 通常的替代方案。
- [单表继承](../单表继承/)：用可空的列处理少数几个已知子类型之间的变化。
- [类表继承](../类表继承/)：每个子类型一张表；当子类型稳定时更好。
- [具体表继承](../具体表继承/)：每个具体子类型一张完整的表，当子类型很少共享查询时是一个选项。
- [多语言持久化](../多语言持久化/)：把灵活的属性数据放在一个文档存储中，而不是强行把它塞进关系型的行之中。
- [反规范化](../反规范化/)：把 EAV 行透视为宽的读模型是一个有意的反规范化步骤。

## 参考文献与延伸阅读

- Bill Karwin，*SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*，Pragmatic Bookshelf，2022 年，“Entity-Attribute-Value”一章。<https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Wikipedia，“Entity-attribute-value model”。<https://en.wikipedia.org/wiki/Entity%E2%80%93attribute%E2%80%93value_model>
- Prakash M. Nadkarni，*Metadata-driven Software Systems in Biomedicine: Designing Systems that Can Adapt to Changing Knowledge*，Springer，2011 年。
- Valentin Dinu 和 Prakash Nadkarni，“Guidelines for the effective use of entity-attribute-value modeling for biomedical databases”，*International Journal of Medical Informatics*，2007 年。
- Prakash M. Nadkarni 等，“Organization of heterogeneous scientific data using the EAV/CR representation”，*Journal of the American Medical Informatics Association*，1999 年。
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，“Serialized LOB”以及继承映射模式，关于替代方案。
- PostgreSQL 文档，“JSON Types”。<https://www.postgresql.org/docs/current/datatype-json.html>
- PostgreSQL 文档，“hstore”。<https://www.postgresql.org/docs/current/hstore.html>
