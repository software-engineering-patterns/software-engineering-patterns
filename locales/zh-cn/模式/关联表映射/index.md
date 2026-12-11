---
title: 关联表映射
slug: 关联表映射
category: enterprise-application
kind: pattern
summary: 把对象之间的一个多对多关联存储为一张单独的链接表，其数据行持有指向两边各自的外键。
aliases:
  - 连接表
  - 链接表
  - 交叉表
  - Join Table
  - Link Table
  - Junction Table
tags:
  - object-relational-mapping
  - persistence
  - associations
  - relational-databases
related:
  - 外键映射
  - 标识字段
  - 标识映射
  - 延迟加载
  - 数据映射器
  - n-1-查询问题
  - 实体-属性-值模型
  - 工作单元
---
# 关联表映射

## 概要

关联表映射把一个多对多关系存储在一张属于它自己的数据表中。这张链接表的每一行都把一个对象的键与另一个对象的键配成一对，所以一个属于三个分类的商品会产生三行数据。这张链接表在内存中没有对应的类：映射器读取它来填充两边的集合，并在这些集合发生变化时写入它。

## 别名

连接表（join table）、链接表（link table）、交叉表（junction table）或交叉引用表（cross-reference table）。在数据建模中，同样的结构被称为[关联实体](https://en.wikipedia.org/wiki/Associative_entity)。ORM 通过注解来命名它，例如 Java Persistence API 中带有 `@JoinTable` 的 `@ManyToMany`、Rails 中的 `has_and_belongs_to_many`，以及 Entity Framework Core 中的跳过导航（skip navigation）。

## 意图

在一个关系模式中表示对象之间的一个[多对多](https://en.wikipedia.org/wiki/Many-to-many_(data_model))关联，而不破坏范式，同时让内存中的模型不包含一个人为的链接对象。

## 问题

一家网上商店销售商品，而商品属于分类。一双越野跑鞋出现在“跑步”、“鞋类”和“春季特卖”之下。“春季特卖”包含数百件商品。在内存中这很容易：每一个 `Product` 都有一个 `Category` 引用的数组。

[外键映射](../外键映射/)无法存储它。`products` 上的一个外键列只能持有一个分类，而不是三个。把键放在 `categories` 上，则让每一个分类只有一件商品。你可以增加 `category_1`、`category_2`、`category_3` 列，但第四个分类会打破这个模式，而每一个查询都必须检查所有三个列。你可以把一个以逗号分隔的 ID 列表存储在一个文本列中，Bill Karwin 称之为“乱穿马路”（Jaywalking）反模式：没有任何约束能够保护这些 ID，没有任何索引能够高效地找到“分类 12 中的所有商品”，而一个被重命名或删除的分类会留下垃圾。

关系模型的答案是第三张数据表，它唯一的工作就是记录哪些配对是存在的。对应用程序来说，难点在于这张数据表没有一个自然的对象。为一件商品添加一个分类的代码，不应当不得不构造一个“ProductCategoryLink”；映射器必须把这张表隐藏起来，同时仍然保持它的正确性，并保持加载的快速。

## 背景与制约因素

- **两边都有许多伙伴。** 任何一张表都无法在不重复数据行或列的情况下持有这个链接。
- **内存中的模型想要普通的集合。** 一件商品的分类是一个 `Category` 对象的列表，而这正是领域代码应当看到的东西。
- **完整性很重要。** 一个指向已删除商品的链接或者一个重复的配对是一个缺陷，数据库可以通过约束和一个复合主键来防止它。
- **加载要多付出一跳的代价。** 每一次加载商品都必须触及链接表，而逐个地加载一页商品会让查询成倍增加。
- **集合是增量地变化的。** 领域代码添加和移除分类；映射器必须把这些转换为链接数据行的插入和删除。
- **链接往往会长出数据。** 产品团队很快就会要求“在分类中的位置”或者“从何时起被推荐”，而一张纯粹的链接表没有地方放这些东西。

## 解决方案

创建一张带有两个外键列的链接表，关联的每一边一个，并让这一对成为[复合键](https://en.wikipedia.org/wiki/Composite_key)。两个被引用的类都需要一个[标识字段](../标识字段/)来提供这些键。

要加载一个对象的集合，就从链接表中进行选择，与远端的表进行连接，并按近端的键进行过滤。要一次性加载许多对象的集合，就按一组近端的键进行过滤，并在内存中对结果进行分组。让每一个远端的数据行都经过一个[标识映射](../标识映射/)，使“跑步”无论被多少件商品引用都只是一个对象。

在保存时，把内存中的集合与链接表中存储的配对进行比较，然后删除消失了的配对，并插入新的配对。许多工具所使用的另一种方式是删除所有者的每一个链接数据行，然后重新插入整个集合。这更简单，并且是安全的，因为链接数据行不携带任何属于它们自己的数据，不过它会写入更多的东西，并且可能会搅动索引。

参与者：

- **两个相关联的类**（`Product` 和 `Category`），各自持有一个集合（或者如果关联只在一个方向上导航的话，只有其中一个持有）。
- **链接表**（`product_categories`），带有两个外键和一个复合主键。
- **拥有这个关联的映射器**，它读取和写入链接表，并且没有为它准备的内存中的类。

## 结构

```mermaid
erDiagram
  PRODUCTS ||--o{ PRODUCT_CATEGORIES : "is listed in"
  CATEGORIES ||--o{ PRODUCT_CATEGORIES : "lists"
  PRODUCTS {
    int id PK
    string sku
    string name
  }
  PRODUCT_CATEGORIES {
    int product_id PK, FK
    int category_id PK, FK
  }
  CATEGORIES {
    int id PK
    string name
  }
```

这张图展示的是数据库这一边。一件商品有零个或多个链接数据行，一个分类也是如此；每一个链接数据行恰好属于每一边中的一个。在内存中，没有 `ProductCategory` 类。`Product.categories` 是一个普通的数组，而 `ProductMapper` 是唯一知道链接表存在的代码。

## 示例

映射器用两次查询加载一页商品及其分类，而不管页面的大小如何，并用一个集合差来保存分类的变化。

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

class Category {
  constructor(readonly id: number, public name: string) {}
}

class Product {
  constructor(
    readonly id: number,
    readonly sku: string,
    public name: string,
    public categories: Category[] = [],
  ) {}

  addCategory(category: Category): void {
    if (!this.categories.some((c) => c.id === category.id)) this.categories.push(category);
  }

  removeCategory(categoryId: number): void {
    this.categories = this.categories.filter((c) => c.id !== categoryId);
  }
}

type ProductRow = { id: number; sku: string; name: string };
type LinkRow = { product_id: number; category_id: number; category_name: string };

class ProductMapper {
  private readonly categoryMap = new Map<number, Category>();

  constructor(private readonly db: Sql) {}

  async findPage(limit: number, offset: number): Promise<Product[]> {
    const rows = await this.db.query<ProductRow>(
      "SELECT id, sku, name FROM products ORDER BY id LIMIT $1 OFFSET $2",
      [limit, offset],
    );
    const products = rows.map((r) => new Product(r.id, r.sku, r.name));
    await this.loadCategories(products);
    return products;
  }

  // One query for the whole page avoids a link-table lookup per product.
  private async loadCategories(products: Product[]): Promise<void> {
    if (products.length === 0) return;
    const byId = new Map(products.map((p) => [p.id, p]));
    const links = await this.db.query<LinkRow>(
      `SELECT pc.product_id, c.id AS category_id, c.name AS category_name
         FROM product_categories pc
         JOIN categories c ON c.id = pc.category_id
        WHERE pc.product_id = ANY($1)
        ORDER BY c.name`,
      [[...byId.keys()]],
    );
    for (const link of links) {
      const category = this.category(link.category_id, link.category_name);
      byId.get(link.product_id)!.categories.push(category);
    }
  }

  private category(id: number, name: string): Category {
    let c = this.categoryMap.get(id);
    if (!c) {
      c = new Category(id, name);
      this.categoryMap.set(id, c);
    }
    return c;
  }

  async saveCategories(product: Product, db: Sql = this.db): Promise<void> {
    const stored = await db.query<{ category_id: number }>(
      "SELECT category_id FROM product_categories WHERE product_id = $1",
      [product.id],
    );
    const before = new Set(stored.map((r) => r.category_id));
    const after = new Set(product.categories.map((c) => c.id));

    const removed = [...before].filter((id) => !after.has(id));
    const added = [...after].filter((id) => !before.has(id));

    if (removed.length > 0) {
      await db.query(
        "DELETE FROM product_categories WHERE product_id = $1 AND category_id = ANY($2)",
        [product.id, removed],
      );
    }
    if (added.length > 0) {
      await db.query(
        `INSERT INTO product_categories (product_id, category_id)
         SELECT $1, unnest($2::int[])
         ON CONFLICT DO NOTHING`,
        [product.id, added],
      );
    }
  }
}

// Usage: move every product in a discontinued category into "Clearance".
export async function retireCategory(db: Sql, retiredId: number, clearance: Category): Promise<number> {
  const mapper = new ProductMapper(db);
  let changed = 0;
  for (let offset = 0; ; offset += 100) {
    const page = await mapper.findPage(100, offset);
    if (page.length === 0) break;
    const affected = page.filter((p) => p.categories.some((c) => c.id === retiredId));
    await db.transaction(async (tx) => {
      for (const product of affected) {
        product.removeCategory(retiredId);
        product.addCategory(clearance);
        await mapper.saveCategories(product, tx);
      }
    });
    changed += affected.length;
  }
  return changed;
}
```

它背后的模式：

```sql
CREATE TABLE product_categories (
  product_id  integer NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  category_id integer NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  PRIMARY KEY (product_id, category_id)
);
CREATE INDEX product_categories_by_category ON product_categories (category_id, product_id);
```

复合主键防止了重复的配对，并服务于按商品进行的查找。第二个索引服务于相反的问题，即“哪些商品在这个分类中”，而主键的列顺序无法高效地回答这个问题。`ON DELETE CASCADE` 在这里是安全的，因为一旦任何一端不在了，一个链接数据行就毫无意义了。

## 何时使用

- 关系确实是多对多的：商品与分类、用户与角色、学生与课程、文章与标签。
- 你希望数据库保证每一个链接都指向真实的数据行，并且没有任何配对被记录两次。
- 链接不携带属于它自己的数据，或者只携带你乐于将其视为映射的一部分的数据（例如一个排序位置）。
- 来自两个方向的查询都很重要，例如“这件商品的分类”以及“这个分类中的商品”。
- 你需要把一个以逗号分隔的 ID 列或者一组编号的列（`tag1`、`tag2`、`tag3`）替换为约束和索引能够处理的东西。

## 何时不使用

- 关系是一对多的。通过[外键映射](../外键映射/)在子对象上放一个外键，就可以少一张表、少一次连接。
- 链接有着真实的业务数据和行为，例如一次带有成绩和选课日期的选课。把它提升为一个一等的类和数据表，用两个外键映射来映射它，使领域可以谈论它。
- “远端”是一小组固定的标志。当你从不按标志进行查询时，几个布尔列，或者在支持它的数据库中的一个数组列，可能会更简单。
- 整个集合只作为其所有者的一部分被读取和写入，从不跨越所有者被查询。一个[序列化大对象](../序列化大对象/)可能就够了，代价是完整性。
- 你想让一张链接表持有任何类型的配对，并带上一个“类型”列。那种多态的链接无法拥有真正的外键；考虑为每一种配对使用单独的链接表。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 以范式并带有完整的参照完整性来表示多对多链接。 | 每一次加载和保存都要触及一张额外的表和一次额外的连接。 |
| 查询可以用普通的连接和索引在两个方向上进行。 | 一次一个所有者地加载集合会导致 [n-1-查询问题](../n-1-查询问题/)。 |
| 领域模型保持干净：没有链接类，只有集合。 | 链接表在内存中没有身份，所以追踪变化需要比较差异。 |
| 添加或移除一个链接是一次小而廉价的插入或删除。 | 当链接获得了属性时，映射必须被重做为一个真正的实体。 |
| 级联删除会自动清理链接。 | 如果两边都被加载了，双向的集合必须手工保持同步。 |

核心矛盾在于一个想要假装链接是免费的领域模型与一个把链接做成一张表的数据库之间。关联表映射在内存中维持了这种假装，并在映射器中为此付出代价：额外的查询、比较差异的逻辑以及谨慎的批量处理。当链接是纯粹结构性的时候，这很有效。一旦业务开始提出关于链接本身的问题（“这件商品是什么时候被加入特卖的？”），这种假装就破灭了，此时你最好显式地对链接进行建模。

## 实现要点

- **选定一个拥有方。** 如果 `Product` 和 `Category` 都暴露了集合，只让一个映射器写入链接表。Java Persistence API 通过在反向一方使用 `mappedBy` 让这一点变得明确。
- **在两个方向上批量处理。** 用 `ANY($1)` 或 `IN` 为一组所有者加载链接数据行，然后在内存中进行分组。只有当集合常常不被使用时，才应用[延迟加载](../延迟加载/)。
- **为相反的方向建立索引。** 复合主键覆盖了一个方向；增加一个以另一个列开头的索引。
- **删除再重新插入是一条有效的捷径**，适用于链接数据行不持有额外数据的小集合。它比比较差异更容易做对，而一个[工作单元](../工作单元/)可以在提交时应用它。
- **留意有序的集合。** 如果顺序很重要，就为链接表增加一个 `position` 列，并在保存时重写位置。到了这个地步，链接已经开始携带数据了；留意它是否值得拥有自己的类。
- **不要把它与实体-属性-值混为一谈。** 一张链接表把两张实体表的键配成一对。[实体-属性-值模型](../实体-属性-值模型/)把任意的属性存储为数据行，这是一种类型更弱的、不同的权衡。

## 已知应用

- Java Persistence API 中带有 `@JoinTable` 的 `@ManyToMany`，由 Hibernate 和 EclipseLink 实现。
- Ruby on Rails 的 Active Record 中，`has_and_belongs_to_many` 使用一张光秃秃的连接表，而当链接携带数据时，`has_many :through` 会映射一个连接模型。
- Entity Framework Core 为带有跳过导航的多对多关系创建一个隐式的连接实体，并允许你配置一个带有负载的显式连接实体。
- Django 的 `ManyToManyField` 会自动创建一张中间表，并接受一个 `through` 模型，用于带有额外字段的链接。
- Prisma 支持由一张生成的关系表作为支撑的隐式多对多关系，也支持带有一个链接模型的显式多对多关系。

## 相关模式

- [外键映射](../外键映射/)：用于一对一和一对多链接的更简单的映射；链接表的每一列本身都是一个外键。
- [标识字段](../标识字段/)：提供链接表所存储的键。
- [标识映射](../标识映射/)：为每一个共享的数据行保留一个内存中的对象，例如一个被许多商品引用的分类。
- [延迟加载](../延迟加载/)：推迟加载一个需要额外连接的集合。
- [数据映射器](../数据映射器/)：把链接表从领域模型中隐藏起来的那一层。
- [工作单元](../工作单元/)：可以收集链接的插入和删除，并在提交时应用它们。
- [n-1-查询问题](../n-1-查询问题/)：逐个所有者地加载链接数据行的性能陷阱。
- [实体-属性-值模型](../实体-属性-值模型/)：一张表面上相似的数据行表，解决的是一个不同的问题。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。这个模式的出处。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Association Table Mapping”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/associationTableMapping.html>
- Bill Karwin，*SQL Antipatterns: Avoiding the Pitfalls of Database Programming*，Pragmatic Bookshelf，2010 年。“Jaywalking”一章讲解了以逗号分隔的替代方案，以及为什么交叉表胜过它。<https://pragprog.com/titles/bksqla/sql-antipatterns/>
- Scott W. Ambler，“Mapping Objects to Relational Databases: O/R Mapping In Detail”，Agile Data。<http://www.agiledata.org/essays/mappingObjects.html>
- Microsoft，“Many-to-many relationships”，Entity Framework Core 文档。<https://learn.microsoft.com/en-us/ef/core/modeling/relationships/many-to-many>
- Ruby on Rails Guides，“Active Record Associations”。<https://guides.rubyonrails.org/association_basics.html>
- Prisma 文档，“Many-to-many relations”。<https://www.prisma.io/docs/orm/prisma-schema/data-model/relations/many-to-many-relations>
- Wikipedia，“Associative entity”。<https://en.wikipedia.org/wiki/Associative_entity>
- Wikipedia，“Many-to-many (data model)”。<https://en.wikipedia.org/wiki/Many-to-many_(data_model)>
