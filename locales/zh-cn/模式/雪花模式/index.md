---
title: 雪花模式
slug: 雪花模式
category: data
kind: pattern
summary: 一种其维度表被规范化为由更小的查找表组成的链条的维度模型，用查询时更多的连接换取更简单的维护和更少的冗余。
aliases:
  - 雪花模型
  - 雪花化维度
  - Snowflake model
  - Snowflaked dimensions
tags:
  - data-warehousing
  - dimensional-modeling
  - analytics
  - normalization
related:
  - 星型模式
  - 缓慢变化维
  - 反规范化
  - 数据保险库
  - 抽取-转换-加载
  - 物化视图
  - 奖牌架构
---
# 雪花模式

## 概要

一个雪花模式是一个其维度表已被规范化的[星型模式](../星型模式/)。不再是一张在每一行上重复子类目和类目的宽 `product` 维度，而是商品行指向一个子类目行，子类目行又指向一个类目行。在白板上画出来时，环绕着中心事实表的分支维度链看起来就像一片雪花，这就是这个名字的由来。

## 别名

雪花模型（snowflake model）；雪花化维度（snowflaked dimensions）。Ralph Kimball 把规范化一个维度的行为称为“雪花化”，并把挂在一个维度上的一张单一的、被有意规范化的旁表称为一个“支架”（outrigger）。

## 意图

从一个[维度模型](https://en.wikipedia.org/wiki/Dimensional_modeling)的维度表中移除冗余，使每一个描述性属性，例如一个类目名称或一位区域经理，只被存储一次，并在一个地方被修改，同时让事实表及其粒度保持与在一个星型模式中完全一样。

## 问题

想象一家零售商的销售数据集市，有 400,000 个商品、2,000 家门店以及数十亿个销售商品行。在一个星型模式中，商品维度是一张单一的宽表：SKU、商品名称、品牌、子类目、子类目采购员、类目、类目毛利目标、部门，等等。门店维度在每一个门店行上重复城市、州、区域、区域经理和国家。

这是可行的，直到业务进行了重组。商品运营部门合并了两个类目，并重新分配了 60,000 个商品。一个区域换了一位新的经理。在宽维度中，这些变更中的每一个都是一次跨越数万行的批量更新，而如果加载作业在更新了一半之后失败了，报告就会暂时对一个商品属于哪个类目产生分歧。同样的类目属性被复制到了第二个用于库存的数据集市之中，而这两个副本会产生漂移。

另一种压力来自数据源一侧。运营系统中的商品目录已经是规范化的了：商品、子类目、类目和部门是带有它们自己的键和所有者的单独的表。把它们扁平化为一个维度意味着要编写和维护转换逻辑，而负责数据仓库的团队宁愿镜像源的层次结构，也不愿重新发明它。

## 背景与制约因素

- **冗余与连接代价。** 一个扁平的维度在每一行上重复层次属性；一个规范化的维度只存储它们一次，但在查询时每一个层次级别都要付出一次连接的代价。
- **更新异常。** [数据库规范化](https://en.wikipedia.org/wiki/Database_normalization)的存在，是为了阻止一个单一的事实被存储在好几个可能会不一致的地方。宽维度重新引入了那种风险。
- **存储是廉价的；维度很小。** 在大多数数据仓库中，事实表比所有维度加在一起还要大几个数量级，所以规范化维度所节省的空间通常微不足道。
- **业务用户和 BI 工具想要简单的模型。** 编写 SQL 的分析人员以及诸如 Power BI 之类的工具中的语义层，在每一个维度都是一张直接连接到事实的表时表现最好。
- **共享的层次结构。** 有些层次结构（地理、日历、组织）被好几个维度和数据集市重用；把它们保留在一张表中会给它们一个所有者。
- **非常大的或者易变的维度。** 一个有数千万行、并带有一个经常变化的人口统计区间的客户维度，可以从把易变的部分拆分出去中受益。

## 解决方案

让事实表保持与在一个星型模式中完全一样：在一个声明好的粒度上，每一个业务事件一行，数值度量，以及指向维度的外键。然后沿着它们自然的层次结构规范化部分或全部维度，通常是规范化到[第三范式](https://en.wikipedia.org/wiki/Third_normal_form)。一个层次结构的每一个级别都变成它自己的、带有一个[代理键](https://en.wikipedia.org/wiki/Surrogate_key)的表，而每一个更低的级别都携带一个指向上一级的外键。

参与者有：

- **事实表**：在一个固定粒度上的度量，带有指向每一个维度最低级别的外键。
- **基础维度表**：事实所引用的维度行，例如 `dim_product` 或 `dim_store`。
- **层次表**：每一个层次级别一张表（`dim_subcategory`、`dim_category`、`dim_city`、`dim_region`），每一张都被下一级所引用。
- **加载器**：[抽取-转换-加载](../抽取-转换-加载/)步骤，它在插入基础维度行之前解析或创建每一个层次行，使键自上而下地存在。
- **展示视图**（可选，但推荐）：把每一条链连接回一个扁平的、星型形态的维度以供分析人员使用的视图或[物化视图](../物化视图/)。

在实践中，很少有团队把一切都雪花化。常见的、站得住脚的形式是部分雪花化：让大多数维度保持扁平，只把一个共享的或非常大的层次结构规范化为一个支架。

## 结构

```mermaid
erDiagram
    FACT_SALES }o--|| DIM_DATE : "sold on"
    FACT_SALES }o--|| DIM_PRODUCT : "for"
    FACT_SALES }o--|| DIM_STORE : "at"
    DIM_PRODUCT }o--|| DIM_SUBCATEGORY : "belongs to"
    DIM_SUBCATEGORY }o--|| DIM_CATEGORY : "belongs to"
    DIM_STORE }o--|| DIM_CITY : "located in"
    DIM_CITY }o--|| DIM_REGION : "part of"
    FACT_SALES {
        int date_key
        int product_key
        int store_key
        int quantity
        decimal net_amount
    }
    DIM_PRODUCT {
        int product_key
        string sku
        string name
        int subcategory_key
    }
    DIM_CATEGORY {
        int category_key
        string name
        decimal margin_target
    }
```

中心的事实表与一个星型模式中的相比没有变化。日期维度保持扁平，因为日历属性永远不会改变，并且重复起来很廉价。商品和门店被雪花化了：一个按类目对销售进行分组的查询必须从事实走到商品、再到子类目、再到类目，在一个星型模式只需要一次连接的地方需要三次连接。修改一个类目的毛利目标是一次单行的更新。

## 示例

下面的 TypeScript 展示了重要的两个方面：一个对来自目录系统的传入商品行进行雪花化的加载器，它自上而下地解析每一个层次级别；以及一个为类目级别的销售报告生成连接链的查询辅助函数。`Sql` 接口代表任何 PostgreSQL 风格的客户端。

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

interface CatalogProduct {
  sku: string;
  name: string;
  brand: string;
  subcategory: string;
  category: string;
  categoryMarginTarget: number;
}

class ProductDimensionLoader {
  // Caches natural key -> surrogate key for the duration of one load.
  private readonly categoryKeys = new Map<string, number>();
  private readonly subcategoryKeys = new Map<string, number>();

  constructor(private readonly db: Sql) {}

  async load(products: readonly CatalogProduct[]): Promise<number> {
    let loaded = 0;
    for (const p of products) {
      const categoryKey = await this.categoryKey(p.category, p.categoryMarginTarget);
      const subcategoryKey = await this.subcategoryKey(p.subcategory, categoryKey);
      await this.db.query(
        `INSERT INTO dim_product (sku, name, brand, subcategory_key)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (sku) DO UPDATE
           SET name = EXCLUDED.name,
               brand = EXCLUDED.brand,
               subcategory_key = EXCLUDED.subcategory_key`,
        [p.sku, p.name, p.brand, subcategoryKey],
      );
      loaded++;
    }
    return loaded;
  }

  private async categoryKey(name: string, marginTarget: number): Promise<number> {
    const cached = this.categoryKeys.get(name);
    if (cached !== undefined) return cached;
    const [row] = await this.db.query<{ category_key: number }>(
      `INSERT INTO dim_category (name, margin_target) VALUES ($1, $2)
       ON CONFLICT (name) DO UPDATE SET margin_target = EXCLUDED.margin_target
       RETURNING category_key`,
      [name, marginTarget],
    );
    if (!row) throw new Error(`could not resolve category ${name}`);
    this.categoryKeys.set(name, row.category_key);
    return row.category_key;
  }

  private async subcategoryKey(name: string, categoryKey: number): Promise<number> {
    const cacheKey = `${categoryKey}/${name}`;
    const cached = this.subcategoryKeys.get(cacheKey);
    if (cached !== undefined) return cached;
    const [row] = await this.db.query<{ subcategory_key: number }>(
      `INSERT INTO dim_subcategory (name, category_key) VALUES ($1, $2)
       ON CONFLICT (name, category_key) DO UPDATE SET name = EXCLUDED.name
       RETURNING subcategory_key`,
      [name, categoryKey],
    );
    if (!row) throw new Error(`could not resolve subcategory ${name}`);
    this.subcategoryKeys.set(cacheKey, row.subcategory_key);
    return row.subcategory_key;
  }
}

interface CategorySales {
  category: string;
  region: string;
  net_amount: string; // numeric columns arrive as strings from most drivers
}

async function salesByCategoryAndRegion(db: Sql, fromDate: string, toDate: string) {
  return db.query<CategorySales>(
    `SELECT c.name AS category, r.name AS region, SUM(f.net_amount) AS net_amount
     FROM fact_sales f
     JOIN dim_date d         ON d.date_key = f.date_key
     JOIN dim_product p      ON p.product_key = f.product_key
     JOIN dim_subcategory sc ON sc.subcategory_key = p.subcategory_key
     JOIN dim_category c     ON c.category_key = sc.category_key
     JOIN dim_store s        ON s.store_key = f.store_key
     JOIN dim_city ci        ON ci.city_key = s.city_key
     JOIN dim_region r       ON r.region_key = ci.region_key
     WHERE d.calendar_date BETWEEN $1 AND $2
     GROUP BY c.name, r.name
     ORDER BY net_amount DESC`,
    [fromDate, toDate],
  );
}

// Usage: nightly load, then a report.
async function nightly(db: Sql, catalog: () => Promise<CatalogProduct[]>) {
  const loader = new ProductDimensionLoader(db);
  const count = await loader.load(await catalog());
  console.log(`loaded ${count} products`);

  const rows = await salesByCategoryAndRegion(db, "2026-11-01", "2026-11-30");
  for (const r of rows) console.log(r.category, r.region, Number(r.net_amount).toFixed(2));
}
```

注意两个方面的代价。加载器必须在子级之前创建父级并缓存它们的键，而一个扁平的维度永远不需要这样做。报告需要七次连接；等价的星型模式查询需要三次。好处同样显而易见：当商品运营部门修改一个类目的毛利目标时，`dim_category` 中的一行发生变化，而每一个商品都会继承它。

## 何时使用

- 一个层次结构被好几个维度或数据集市共享（被门店、客户和供应商维度使用的地理层次），而你希望它有一个所有者和一个副本。
- 一个维度非常大，而它的一小组属性经常变化；把这些属性拆分到一个支架中，可以防止[缓慢变化维](../缓慢变化维/)的历史让这张大表成倍增长。
- 你的数据仓库引擎或 OLAP 工具是围绕着规范化的层次结构设计的，而它的多维数据集或语义层无论如何都会为用户把它们扁平化。
- 你向分析人员暴露扁平化的视图，并把雪花化的表保留为一个内部的、对集成友好的层。
- 层次属性由人来编辑（例如一个维护类目目标的计划团队），并且必须一致地、立即地变化。

## 何时不使用

- 分析人员和 BI 工具直接查询这些表。额外的连接让 SQL 更难编写，更容易出错，也更难被工具建模。
- 主要目标是在一个列式数据仓库上的查询速度。现代引擎通过压缩非常高效地处理宽的、重复的维度列，所以你移除的冗余几乎没有任何代价。
- 唯一的动机是节省空间。维度与事实相比很小；节省下来的空间很少有意义。
- 你的层次结构是参差不齐的，或者会改变形态（跳过了一个子类目级别的商品）。僵硬的级别表很难适合它们；一张桥接表或一个扁平化的路径列通常更好。
- 你需要跨越整个层次结构的历史。在一片雪花的每一个级别上跟踪类型 2 的变更，会让时间点连接比在一个扁平维度中困难得多。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一个层次属性只被存储一次，所以更新是单行的并且是一致的 | 每一个查询有更多的连接，以及更多写错它的方式 |
| 镜像了规范化的源系统，简化了一些加载 | 加载必须遵守先父级后子级的顺序，并逐级解析键 |
| 共享的层次结构在各个数据集市之间有一个所有者 | 对业务用户和 BI 语义层来说更难理解 |
| 更小的维度表 | 与事实表相比，节省的空间通常可以忽略不计 |
| 易变的属性可以被隔离到支架之中 | 跨越好几个级别的时间点历史会变得复杂 |

核心矛盾在于规范化所换来的完整性与维度建模所要提供的可用性之间。Kimball 长期以来的建议是抵制雪花化，因为一个维度模型是供人们查询的，而现代的列式引擎让规范化维度的性能论据变得很薄弱。当一个特定的层次结构有一个真正的所有权或变更管理问题时再进行规范化，并把结果隐藏在扁平的视图之后，使用户看到的模型仍然是一颗星星。

## 实现要点

- **部分地雪花化。** 规范化那一两个有理由这样做的层次结构；让日期、小的代码表以及杂项维度保持扁平。
- **发布扁平的视图。** 为每一个维度创建一个把链重新连接在一起的视图或物化视图。让 BI 工具指向那些视图。
- **自上而下地加载，自下而上地设置键。** 首先 upsert 父级，为这个批次缓存它们的代理键，然后才插入子级。让每一个步骤都是幂等的，使在失败之后重新运行是安全的。
- **注意历史语义。** 如果一个子类目转移到一个新的类目，而你希望报告是“当时的样子”，就要决定历史是存在于基础维度上（商品上的类型 2），还是在层次表上。混合使用两者是重复计数的一个常见来源。
- **检查优化器。** 大多数数据仓库会识别星型连接并对它们进行优化；检查雪花链的查询计划，尤其是在没有良好的连接重排序的引擎上。
- **用已知的总数进行测试。** 一个缺失的层次行会把一次内连接变成悄无声息地丢弃的事实。在自动化测试中，核对带有和不带有雪花连接时的事实总数。

## 已知应用

- 雪花模式是关系型 OLAP（ROLAP）引擎中的一个标准选项；Microsoft SQL Server Analysis Services 多维模型支持由好几张相关的表构建而成的维度。
- 诸如 Snowflake、Amazon Redshift、Google BigQuery 和 Azure Synapse Analytics 之类的数据仓库平台都可以运行雪花模式，尽管它们的文档通常会引导用户为 BI 工作负载使用星型模式。
- Microsoft 的 Power BI 指南描述了雪花维度，并建议为了报告把它们扁平化为单一的模型表。

## 相关模式

- [星型模式](../星型模式/)：反规范化的起点；一片雪花是一颗某些维度被规范化了的星星。
- [反规范化](../反规范化/)：相反的操作，展示视图应用它来把一片雪花重新变回一颗星星。
- [缓慢变化维](../缓慢变化维/)：当一个维度跨越好几张表时会变得更难的历史跟踪。
- [数据保险库](../数据保险库/)：另一种规范化的数据仓库模型，旨在集成和可审计性，而不是查询。
- [抽取-转换-加载](../抽取-转换-加载/)：必须按顺序解析层次键的加载过程。
- [物化视图](../物化视图/)：一种在不放弃规范化存储的情况下提供扁平化维度的方式。
- [奖牌架构](../奖牌架构/)：在一个湖仓中，星型或雪花数据集市通常位于金层之中。

## 参考文献与延伸阅读

- Ralph Kimball 和 Margy Ross，*The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*，第 3 版，Wiley，2013 年。<https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/books/data-warehouse-dw-toolkit/>
- Kimball Group，“Snowflaked Dimensions”，Dimensional Modeling Techniques。<https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/snowflake-dimension/>
- Kimball Group，“Outrigger Dimensions”，Dimensional Modeling Techniques。<https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/outrigger-dimension/>
- W. H. Inmon，*Building the Data Warehouse*，第 4 版，Wiley，2005 年。<https://www.wiley.com/en-us/Building+the+Data+Warehouse%2C+4th+Edition-p-9780764599446>
- Microsoft，“Understand star schema and the importance for Power BI”，Microsoft Learn。<https://learn.microsoft.com/en-us/power-bi/guidance/star-schema>
- Wikipedia，“Snowflake schema”。<https://en.wikipedia.org/wiki/Snowflake_schema>
- Wikipedia，“Star schema”。<https://en.wikipedia.org/wiki/Star_schema>
- Joe Reis 和 Matt Housley，*Fundamentals of Data Engineering*，O'Reilly，2022 年。第 8 章比较了 Inmon、Kimball 和 Data Vault 建模。
