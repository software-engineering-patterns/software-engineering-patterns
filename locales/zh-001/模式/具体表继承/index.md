---
title: 具体表继承
slug: 具体表继承
category: enterprise-application
kind: pattern
summary: 把一个继承层次结构映射到关系数据表，每个具体类一张自给自足的数据表，每一张都持有该类拥有的每一个字段，包括继承而来的字段。
aliases:
  - 每具体类一张表
  - 每具体类型一张表
  - 叶子表继承
  - Table per Concrete Class
  - Table per Concrete Type
  - Leaf Table Inheritance
tags:
  - object-relational-mapping
  - persistence
  - inheritance
  - database-design
related:
  - 类表继承
  - 单表继承
  - 数据映射器
  - 标识字段
  - 外键映射
  - 元数据映射
  - 查询对象
---
# 具体表继承

## 概要

具体表继承把一个继承层次结构中的每一个具体类存储在它自己的数据表中，而每一张这样的数据表都持有该类所需要的每一个列，包括它所继承的字段。抽象的超类根本没有数据表。读取或写入一个对象恰好只触及一张数据表，这让对单个类的访问快速而简单，而跨越整个层次结构的问题则需要一次 `UNION`，并且诸如唯一键之类的跨表规则需要额外的关照。

## 别名

在 Hibernate 中称为每具体类一张表（Table per Concrete Class，`InheritanceType.TABLE_PER_CLASS`），在 Entity Framework Core 中称为每具体类型一张表（Table per Concrete Type，TPC），在一些文献中称为叶子表继承（Leaf Table Inheritance）。SQLAlchemy 称之为具体表继承。

## 意图

把每一个具体类表示为一张完整的、独立的数据表，使每一个对象恰好住在一行中，而处理一个已知类型这种常见情形既不需要连接，也没有用不上的列。

## 问题

设想一家销售两种截然不同商品的商店。实体商品有重量、包装尺寸、运输等级和一个仓库货位。数字商品有下载 URL、文件大小和许可证席位数。两者共享一个 SKU（库存单位）、一个名称、一个价格和一个上架标志，所以在代码中你会对一个抽象的 `Product` 进行建模，下面是 `PhysicalProduct` 和 `DigitalProduct`。

履约服务只处理实体商品：它对它们进行拣货、打包和称重，每小时数千次。许可证服务只处理数字商品。两者都不想看到对方的数据行或列。

使用单表继承时，两个服务都要读取一张宽宽的 `products` 表，里面充满了对一半数据行来说是空的列，而你无法让 `weight_grams` 成为 `NOT NULL`。使用类表继承时，每一次履约查找都要把 `products` 与 `physical_products` 连接起来，而每一次插入都要触及两张数据表。两者都在为一种这些服务从不使用的[多态](https://en.wikipedia.org/wiki/Polymorphism_(computer_science))付出代价。

你想要的是，“一件实体商品”就是一张表中的一行，每一个列都有意义并受到约束，而抽象的 `Product` 存在于代码中，却不强制要求一张它自己的数据表。

## 背景与制约因素

- **大多数访问是按已知的具体类型进行的。** 每一个功能、屏幕或服务都只处理一种对象。
- **每一张数据表都应当是自描述的。** 每一个列都适用于每一行，所以 `NOT NULL` 和 `CHECK` 约束是诚实的。
- **连接和多表写入会增加延迟和锁争用。** 避免它们有助于热点路径。
- **有些问题仍然跨越层次结构。** 按名称搜索、“这个 SKU 是否已被占用”或者一份全站价格报表，都需要每一件商品。
- **身份在整个层次结构中必须是唯一的。** 一个写着“商品 9f3c...”的订单明细行，必须指的是一件商品，无论它住在哪一张表中。
- **超类的变化会产生连锁反应。** 一个添加到抽象类的字段，必须被添加到每一张具体数据表中。

## 解决方案

给每一个具体类一张它自己的数据表。放入这张表的，是该类自己的字段以及它从超类继承的每一个字段所对应的列。抽象类没有数据表；它们的字段会重复地出现在它们之下的每一张具体数据表中。一个对象就是一张表中的一行。

要加载一个你知道其类的对象，就读取那一张表。要加载一个你不知道其类的对象，要么查询每一张具体数据表（通常是在共享的列上使用 `UNION ALL`），要么在其他地方（例如在引用方的数据行中）保留足够的信息，以便知道要去哪一张表里查找。

因为没有公共的数据表，数据库本身无法保证一个标识符或一个 SKU 在各张表之间是唯一的。你通过在构造上就唯一的键（UUID 或一个共享的序列）来解决这个问题，而对于业务键，则通过应用程序检查或一张小小的共享键表来解决。

参与者有：

- **具体数据表**：每个具体类一张，每一张都是完整而独立的。
- **抽象类**：只存在于代码中；它们的字段在每一张具体数据表中重复出现。
- **按类的映射器**：通常每个具体类一个[数据映射器](../数据映射器/)，每一个都非常简单。
- **多态查找器**：一个通过查询所有具体数据表并合并结果来回答跨越层次结构的问题的组件。
- **键生成器**：在所有数据表中都唯一的标识符的来源（参见[标识字段](../标识字段/)）。

## 结构

```mermaid
flowchart LR
    subgraph Code
        Product["Product (abstract)<br/>id, sku, name, priceCents, active"]
        Physical["PhysicalProduct<br/>weightGrams, shippingClass"]
        Digital["DigitalProduct<br/>downloadUrl, fileSizeBytes, licenseSeats"]
        Product --> Physical
        Product --> Digital
    end
    subgraph Database
        PT[("physical_products<br/>id, sku, name, price_cents, active,<br/>weight_grams, shipping_class")]
        DT[("digital_products<br/>id, sku, name, price_cents, active,<br/>download_url, file_size_bytes, license_seats")]
    end
    Physical -. "one row" .-> PT
    Digital -. "one row" .-> DT
```

`Product` 没有数据表。`PhysicalProduct` 映射到 `physical_products`，它在自己的列旁边重复了共享的列（`id`、`sku`、`name`、`price_cents`、`active`）。`DigitalProduct` 在 `digital_products` 中做同样的事情。一次履约查询读取一张表，没有连接。一次全目录的搜索读取两张表并把它们合并起来，而在这种合并中，只有共享的列是对齐的。

## 示例

模式在每一张表中重复了共享的列。一张小小的 `product_skus` 表在整个层次结构中强制保证 SKU 的唯一性，因为任何一张具体数据表都无法单独做到这一点。

```sql
CREATE TABLE product_skus (
  sku  text PRIMARY KEY,
  kind text NOT NULL CHECK (kind IN ('physical', 'digital'))
);

CREATE TABLE physical_products (
  id             uuid PRIMARY KEY,
  sku            text NOT NULL UNIQUE REFERENCES product_skus (sku),
  name           text NOT NULL,
  price_cents    integer NOT NULL CHECK (price_cents >= 0),
  active         boolean NOT NULL,
  weight_grams   integer NOT NULL CHECK (weight_grams > 0),
  shipping_class text NOT NULL
);

CREATE TABLE digital_products (
  id              uuid PRIMARY KEY,
  sku             text NOT NULL UNIQUE REFERENCES product_skus (sku),
  name            text NOT NULL,
  price_cents     integer NOT NULL CHECK (price_cents >= 0),
  active          boolean NOT NULL,
  download_url    text NOT NULL,
  file_size_bytes bigint NOT NULL,
  license_seats   integer NOT NULL CHECK (license_seats > 0)
);
```

领域类：

```typescript
export type ProductKind = "physical" | "digital";
export type ShippingClass = "letter" | "parcel" | "freight";

export interface ProductFields {
  id: string;
  sku: string;
  name: string;
  priceCents: number;
  active: boolean;
}

export abstract class Product {
  abstract readonly kind: ProductKind;
  constructor(readonly fields: ProductFields) {}
}

export class PhysicalProduct extends Product {
  readonly kind = "physical";
  constructor(fields: ProductFields, readonly weightGrams: number, readonly shippingClass: ShippingClass) {
    super(fields);
  }
}

export class DigitalProduct extends Product {
  readonly kind = "digital";
  constructor(
    fields: ProductFields,
    readonly downloadUrl: string,
    readonly fileSizeBytes: number,
    readonly licenseSeats: number,
  ) {
    super(fields);
  }
}
```

每一个具体类都有一个普通的、单表的映射器。一个共享的基类处理继承而来的列，使它们不必被写两遍。

```typescript
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

interface ProductRow {
  id: string;
  sku: string;
  name: string;
  price_cents: number;
  active: boolean;
}

const fieldsFrom = (row: ProductRow): ProductFields => ({
  id: row.id,
  sku: row.sku,
  name: row.name,
  priceCents: row.price_cents,
  active: row.active,
});

abstract class ConcreteProductMapper<T extends Product, Row extends ProductRow> {
  protected abstract readonly table: string;
  protected abstract readonly kind: ProductKind;
  protected abstract ownColumns(product: T): Record<string, unknown>;
  protected abstract load(row: Row): T;

  constructor(protected readonly db: Sql) {}

  async insert(product: T): Promise<void> {
    const f = product.fields;
    const columns: Record<string, unknown> = {
      id: f.id, sku: f.sku, name: f.name, price_cents: f.priceCents, active: f.active,
      ...this.ownColumns(product),
    };
    const names = Object.keys(columns);
    const placeholders = names.map((_, i) => `$${i + 1}`).join(", ");
    await this.db.transaction(async (tx) => {
      await tx.query("INSERT INTO product_skus (sku, kind) VALUES ($1, $2)", [f.sku, this.kind]);
      await tx.query(
        `INSERT INTO ${this.table} (${names.join(", ")}) VALUES (${placeholders})`,
        Object.values(columns),
      );
    });
  }

  async findById(id: string): Promise<T | undefined> {
    const [row] = await this.db.query<Row>(`SELECT * FROM ${this.table} WHERE id = $1`, [id]);
    return row ? this.load(row) : undefined;
  }

  async findActive(): Promise<T[]> {
    const rows = await this.db.query<Row>(`SELECT * FROM ${this.table} WHERE active ORDER BY name`);
    return rows.map((row) => this.load(row));
  }
}

interface PhysicalRow extends ProductRow {
  weight_grams: number;
  shipping_class: ShippingClass;
}

export class PhysicalProductMapper extends ConcreteProductMapper<PhysicalProduct, PhysicalRow> {
  protected readonly table = "physical_products";
  protected readonly kind = "physical";
  protected ownColumns(p: PhysicalProduct) {
    return { weight_grams: p.weightGrams, shipping_class: p.shippingClass };
  }
  protected load(row: PhysicalRow) {
    return new PhysicalProduct(fieldsFrom(row), row.weight_grams, row.shipping_class);
  }
}

interface DigitalRow extends ProductRow {
  download_url: string;
  file_size_bytes: string; // bigint arrives as a string from most drivers
  license_seats: number;
}

export class DigitalProductMapper extends ConcreteProductMapper<DigitalProduct, DigitalRow> {
  protected readonly table = "digital_products";
  protected readonly kind = "digital";
  protected ownColumns(p: DigitalProduct) {
    return { download_url: p.downloadUrl, file_size_bytes: p.fileSizeBytes, license_seats: p.licenseSeats };
  }
  protected load(row: DigitalRow) {
    return new DigitalProduct(fieldsFrom(row), row.download_url, Number(row.file_size_bytes), row.license_seats);
  }
}
```

跨越层次结构的问题要经过一个单独的查找器，它对共享的列进行联合，然后在需要时委托给正确的具体映射器：

```typescript
export interface ProductSummary extends ProductFields {
  kind: ProductKind;
}

export class ProductCatalog {
  constructor(
    private readonly db: Sql,
    private readonly physical: PhysicalProductMapper,
    private readonly digital: DigitalProductMapper,
  ) {}

  async search(term: string, limit = 20): Promise<ProductSummary[]> {
    const rows = await this.db.query<ProductRow & { kind: ProductKind }>(
      `SELECT id, sku, name, price_cents, active, 'physical' AS kind FROM physical_products
         WHERE active AND name ILIKE $1
       UNION ALL
       SELECT id, sku, name, price_cents, active, 'digital' AS kind FROM digital_products
         WHERE active AND name ILIKE $1
       ORDER BY name
       LIMIT $2`,
      [`%${term}%`, limit],
    );
    return rows.map((row) => ({ ...fieldsFrom(row), kind: row.kind }));
  }

  async load(summary: ProductSummary): Promise<Product | undefined> {
    return summary.kind === "physical"
      ? this.physical.findById(summary.id)
      : this.digital.findById(summary.id);
  }
}
```

在使用中，履约服务只触及一张表，别无其他，而店面搜索则为联合付出代价：

```typescript
const physical = new PhysicalProductMapper(db);
const digital = new DigitalProductMapper(db);
const catalog = new ProductCatalog(db, physical, digital);

await physical.insert(
  new PhysicalProduct(
    { id: crypto.randomUUID(), sku: "MUG-BLUE-12", name: "Blue mug", priceCents: 1_800, active: true },
    420,
    "parcel",
  ),
);

const shippable = await physical.findActive(); // one table, no joins
const hits = await catalog.search("mug");      // both tables, shared columns only
const first = hits[0] ? await catalog.load(hits[0]) : undefined;
console.log(shippable.length, first?.kind);
```

映射器中的数据表名来自一个常量，从不来自用户输入，所以字符串插值是安全的；每一个值仍然要经过一个绑定参数，以避免 [SQL 注入](https://en.wikipedia.org/wiki/SQL_injection)。

## 何时使用

- 几乎所有的读取和写入都针对一个已知的具体类，而跨越层次结构的查询很少见，或者可以慢一些。
- 具体类共享的字段很少，而各自拥有的字段很多，所以单张表的大部分会是空的。
- 不同的团队或服务拥有不同的具体类型，并希望拥有可以按照它们自己的节奏进行索引、分区和迁移的独立数据表。
- 超类是为了代码复用的便利，而不是一个其他数据表需要引用的概念。
- 你希望每个对象的活动部件最少：一行、一张表、一个简单的映射器。

## 何时不使用

- 其他数据表需要一个指向“任何商品”的外键（订单明细行、评价、心愿单）。没有一张共享的数据表，就没有任何东西可以引用；[类表继承](../类表继承/)能给你一张。
- 多态查询很常见，例如在一个排好序、分好页的信息流中列出混合的集合。针对许多张表的联合写起来很慢，难以索引，分页起来也很痛苦。
- 超类经常变化。每一个新的共享字段都是对每一张具体数据表的一次迁移，这很容易出错。
- 层次结构很小，而子类之间只相差一两个列。[单表继承](../单表继承/)更简单，并且能免费地支持多态查询。
- 对象在其生命周期中会改变具体类，而在这里这意味着要把一行数据从一张表移动到另一张表。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 一个对象就是一张表中的一行；访问单个类不需要连接 | 跨越层次结构的查询需要对每一张具体数据表进行 `UNION ALL` |
| 每一个列都适用于每一行，所以约束是诚实的 | 没有一张可以引用的单一数据表，所以指向基类型的外键是不可能的 |
| 每一张表都可以针对它自己的工作负载进行索引、分区和调优 | 标识符和业务键必须通过其他方式在各张表之间保持唯一 |
| 简单的映射器、简单的插入，一个对象不需要多表事务 | 共享的列是重复的；一次超类的变化就是对每一张表的一次迁移 |
| 增加一个具体类只是增加一张数据表，而不触及其他数据表 | 把一个对象转移到另一个类，意味着要在数据表之间移动它的数据行 |
| 数据表对外部读者来说很容易理解 | 针对“所有商品”的报表必须知道每一张表，并且要随着数据表的增加而跟进 |

核心矛盾在于对每一个具体类型的快速、独立的访问，与把层次结构当作一个整体来对待的能力之间。具体表继承极力优化前者：当代码一次只处理一个类时，它是可能的映射中最简单的一种。它放弃了让引用和跨类型查询变得容易的共享身份。如果你发现自己在好几个地方编写同样的 `UNION`，或者希望有一个指向基类的外键，那么这个层次结构被多态地使用的程度就超出了这个模式的预期，而类表继承或单表继承会更好地为你服务。

## 实现要点

- **让主键在各张表之间唯一。** 为所有的具体数据表使用 UUID 或单个共享的数据库序列。各张表各自的自增计数器会两次分发出同一个 `id`，而一个只以 `id` 为键的[标识映射](../标识映射/)随后就会把两个对象混淆。
- **显式地守护业务键。** 需要一张小小的键表（就像上面的 `product_skus`）、一个触发器或者单个服务中的一项检查，来让诸如 SKU 之类的值在各张表之间保持唯一。
- **有意识地处理对基类型的引用。** 常见的选择是一对列（`product_kind`、`product_id`），没有由数据库强制执行的外键；或者每一张具体数据表一个可空的外键列，再加上一个恰好设置了其中一个的 `CHECK`。两者都是权宜之计，所以在选择这个模式之前，先数一数你需要多少个这样的引用。
- **把联合放在一个地方。** 把跨越层次结构的查询放在一个查找器或一个数据库视图中，使一张新的具体数据表只需在一个地方添加。只选择共享的列，用 `NULL` 填充其他任何东西，并显式地列出列，而不是依赖于 `SELECT *` 的列顺序。
- **把共享的列自动化。** 一次超类字段的变化必须触及每一张表；从类定义或一个[元数据映射](../元数据映射/)中生成迁移，而不是手工编辑每一张表。
- **了解你的数据库的内置功能。** PostgreSQL 的表继承让一张父表可以自动查询它的子表，这与这个模式相似，但它的文档警告说，唯一约束和外键并不会跨越父表和子表。
- **测试跨表的不变式。** 编写尝试在各张表之间插入重复的标识符和 SKU 的测试，因为没有任何单个约束能保护你。

## 已知应用

- Hibernate 和 Jakarta Persistence API 以 `@Inheritance(strategy = InheritanceType.TABLE_PER_CLASS)` 的形式支持这种映射，对多态加载使用 `UNION` 查询。
- 从 EF Core 7.0 开始，Entity Framework Core 以每具体类型一张表（TPC）策略的形式支持它，并且它的文档推荐使用在各张表之间唯一的键生成方式，例如序列或 GUID。
- SQLAlchemy 支持具体表继承，包括通过一次联合进行的多态加载。
- Django 的抽象基类会产生同样的数据表布局：每一个子模型得到一张带有继承字段的数据表，而抽象父类没有数据表，不过 Django 并不提供跨越它们的多态查询。
- TypeORM 使用一个抽象基础实体，把这种布局记录为“Concrete Table Inheritance”。

## 相关模式

- [类表继承](../类表继承/)：每个类一张表，带有共享的键；以连接为代价支持对基类型的引用。
- [单表继承](../单表继承/)：整个层次结构位于一张表中；廉价的多态查询，许多空列。
- [数据映射器](../数据映射器/)：实现这种映射的那一层；在这里，通常每个具体类一个小映射器。
- [标识字段](../标识字段/)：身份在所有的具体数据表之间必须是唯一的，这决定了你如何生成它。
- [外键映射](../外键映射/)：在这里更难，因为对基类型的引用没有单一的目标数据表。
- [元数据映射](../元数据映射/)：让一个 ORM 可以从一个声明中生成重复的列和联合查询。
- [查询对象](../查询对象/)：跨越层次结构的联合的一个好归宿，使调用者不必重复它。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。最初的目录条目，包括对必须在各张表之间唯一的键的讨论。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Concrete Table Inheritance”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/concreteTableInheritance.html>
- Scott W. Ambler，“Mapping Objects to Relational Databases: O/R Mapping In Detail”，agiledata.org。<http://www.agiledata.org/essays/mappingObjects.html>
- Microsoft，“Inheritance”，Entity Framework Core 文档。讲解了 TPC 策略及其对键生成的要求。<https://learn.microsoft.com/en-us/ef/core/modeling/inheritance>
- Hibernate ORM 用户指南，“Inheritance”一节。<https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- SQLAlchemy 文档，“Mapping Class Inheritance Hierarchies”。<https://docs.sqlalchemy.org/en/20/orm/inheritance.html>
- PostgreSQL 文档，“Inheritance”。包括关于跨越继承表的唯一约束和外键的注意事项。<https://www.postgresql.org/docs/current/ddl-inherit.html>
- Wikipedia，“Object-relational mapping”。<https://en.wikipedia.org/wiki/Object%E2%80%93relational_mapping>
