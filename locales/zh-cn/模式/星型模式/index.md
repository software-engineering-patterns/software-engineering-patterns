---
title: 星型模式
slug: 星型模式
category: data
kind: pattern
summary: 把分析数据建模为一张由数值度量组成的中心事实表，周围环绕着描述它们的反规范化维度表，使查询成为简单的连接和快速的聚合。
aliases:
  - 星型连接模式
  - 维度模型
  - Star Join Schema
  - Dimensional Model
tags:
  - data-warehousing
  - dimensional-modeling
  - analytics
  - sql
related:
  - 雪花模式
  - 缓慢变化维
  - 反规范化
  - 数据保险库
  - 数据湖仓
  - 物化视图
  - 数据湖
---
# 星型模式

## 概要

一个星型模式围绕着业务过程组织分析数据。每一个过程，例如零售销售或发货，都会得到一张事实表，它的行是在一个声明好的粒度上的度量（数量、金额、持续时间），外加指向维度表的外键。每一张维度表（日期、商品、门店、客户）都是宽的、扁平的、反规范化的，持有人们用来过滤和分组的描述性属性。在白板上画出来时，事实表位于中间，维度环绕在它的周围，就像一颗星星。

## 别名

星型连接模式（star join schema）、维度模型（dimensional model）。维度模型是更宽泛的方法；星型模式是它在一个关系型数据库中的物理形式。

## 意图

通过把度量与上下文分离开来，并把上下文扁平化为少数几张宽的、可预测的表，让分析数据易于理解并且查询起来很快。

## 问题

一家零售商的分析人员直接查询运营型订单数据库。为了回答“上个季度每一周按商品类目和区域统计的销售件数”，他们要连接 `orders`、`order_lines`、`products`、`product_subcategories`、`product_categories`、`stores`、`addresses`、`cities`、`regions` 以及一个自制的日历，总共十一张表。每一位分析人员编写的连接都略有不同。一个人忘记了被取消的订单会带着一个状态标志留在 `orders` 中；另一个人把退货的商品统计了两次。这些查询与结账流量争夺同一个数据库，并拖慢了它。两个本应一致的仪表板对同一周显示了不同的收入，而没有人能说清楚哪一个是对的。

运营型模式并没有错。它处于[第三范式](https://en.wikipedia.org/wiki/Third_normal_form)，为许多小的、一致的写入而优化。分析需要的恰恰相反：很少的写入、巨大的扫描，以及一个业务用户可以读懂的结构。

## 背景与制约因素

- **分析查询会进行扫描和聚合。** 它们读取数百万行，并按少数几个属性对它们进行分组。
- **人们需要理解模型。** 分析人员、商业智能（BI）工具以及现在的语言模型助手，面对少数几张显而易见的表时，比面对几十张规范化的表时做得更好。
- **报告之间的一致性很重要。** 收入在每一个仪表板上都必须意味着同样的东西。
- **业务过程有着自然的度量和上下文。** 销售有金额；它们发生在一个日期、在一家门店、针对一个商品、卖给一位客户。
- **存储是廉价的，连接和困惑是昂贵的。** 在每一个商品行上重复“饮料”代价很小；为了找到它而进行一次五张表的连接代价很大。
- **历史必须被处理。** 描述性的属性会随着时间而变化。

## 解决方案

把每一个业务过程建模为一张事实表，外加为它提供上下文的维度。

- **首先声明粒度。** 准确地说明一个事实行代表什么，例如“一张销售收据上的一个商品行”。每一个度量和维度都必须忠实于那个粒度。
- **事实表**：窄而长。它持有指向每一个维度的外键，以及数值型的、最好是可加的度量，例如数量和净金额。它也可以持有退化维度，即像收据编号这样没有自己的属性的标识符。
- **维度表**：宽而短。每一张都有一个[代理键](https://en.wikipedia.org/wiki/Surrogate_key)、来自数据源的自然键，以及被扁平化到一张表中的每一个描述性属性：商品名称、品牌、子类目、类目、部门。
- **日期维度**：每一个日历日一个维度行，携带财务期间、节假日、星期名称，以及业务会据以过滤的任何其他东西。它取代了每一个查询中的日期运算。
- **一致性维度**：在多张事实表之间共享的维度（用于销售、库存和退货的同一张商品表和日期表），使不同的过程可以被可靠地比较。

查询遵循一种形态，即星型连接：过滤维度，在代理键上把它们连接到事实，按维度属性进行分组，并聚合事实度量。许多数据库会识别这种形态并对它进行优化。

维度会随着时间而变化；它们如何记录这一点，是[缓慢变化维](../缓慢变化维/)技术的工作。如果你改为把维度规范化为子表（商品到子类目到类目），你得到的就是一个[雪花模式](../雪花模式/)：更少的冗余，更多的连接。一个星型模式是只应用于上下文表的有意的[反规范化](../反规范化/)；事实表保持精简。

## 结构

```mermaid
erDiagram
    FACT_SALES }o--|| DIM_DATE : date_key
    FACT_SALES }o--|| DIM_PRODUCT : product_key
    FACT_SALES }o--|| DIM_STORE : store_key
    FACT_SALES }o--|| DIM_CUSTOMER : customer_key
    FACT_SALES {
        int date_key FK
        int product_key FK
        int store_key FK
        int customer_key FK
        string receipt_number "degenerate dimension"
        int quantity
        int net_amount_cents
        int discount_cents
    }
    DIM_DATE {
        int date_key PK
        date full_date
        string day_of_week
        string fiscal_quarter
        boolean is_holiday
    }
    DIM_PRODUCT {
        int product_key PK
        string sku
        string product_name
        string brand
        string category
        string department
    }
    DIM_STORE {
        int store_key PK
        string store_code
        string city
        string region
    }
    DIM_CUSTOMER {
        int customer_key PK
        string customer_id
        string loyalty_tier
        string region
    }
```

事实表通过一个单一的整数键引用每一个维度。维度之间不互相引用。任何形如“按属性统计度量、按属性过滤”的问题，都会变成一张事实表加上它所需要的维度，而永远不会是一条连接链。

## 示例

ETL（抽取、转换、加载）作业把运营型的订单商品行变成事实行。它的主要工作是把自然键解析为代理键，并把缺失的引用映射到一个“未知”成员，使没有任何事实被悄无声息地丢弃。

```typescript
interface OrderLine {
  receiptNumber: string;
  soldAt: Date;
  sku: string;
  storeCode: string;
  customerId: string | null; // anonymous checkouts have none
  quantity: number;
  unitPriceCents: number;
  discountCents: number;
}

interface SalesFact {
  dateKey: number;
  productKey: number;
  storeKey: number;
  customerKey: number;
  receiptNumber: string;
  quantity: number;
  netAmountCents: number;
  discountCents: number;
}

const UNKNOWN_MEMBER = -1; // every dimension has a row with this key

/** Date keys are yyyymmdd integers: readable, sortable, and stable. */
export function toDateKey(d: Date): number {
  return d.getUTCFullYear() * 10_000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();
}

export class SalesFactBuilder {
  constructor(
    private readonly productKeys: ReadonlyMap<string, number>,
    private readonly storeKeys: ReadonlyMap<string, number>,
    private readonly customerKeys: ReadonlyMap<string, number>,
    private readonly onUnknown: (dimension: string, naturalKey: string) => void,
  ) {}

  build(line: OrderLine): SalesFact {
    return {
      dateKey: toDateKey(line.soldAt),
      productKey: this.lookup("product", this.productKeys, line.sku),
      storeKey: this.lookup("store", this.storeKeys, line.storeCode),
      customerKey: line.customerId
        ? this.lookup("customer", this.customerKeys, line.customerId)
        : UNKNOWN_MEMBER,
      receiptNumber: line.receiptNumber,
      quantity: line.quantity,
      netAmountCents: line.quantity * line.unitPriceCents - line.discountCents,
      discountCents: line.discountCents,
    };
  }

  private lookup(dimension: string, keys: ReadonlyMap<string, number>, naturalKey: string): number {
    const key = keys.get(naturalKey);
    if (key === undefined) {
      this.onUnknown(dimension, naturalKey); // flag for a data-quality report, do not drop the sale
      return UNKNOWN_MEMBER;
    }
    return key;
  }
}
```

在读取一侧，每一份报告都有同样的形态。一个小的、带类型的查询函数把星型连接保持在一个地方，并让调用方从一个允许列表中选择分组属性，这也让用户输入不会进入 SQL 文本之中。

```typescript
interface Db {
  query<T>(sql: string, params: unknown[]): Promise<T[]>;
}

const GROUPABLE = {
  category: "p.category",
  brand: "p.brand",
  region: "s.region",
  fiscalQuarter: "d.fiscal_quarter",
  dayOfWeek: "d.day_of_week",
  loyaltyTier: "c.loyalty_tier",
} as const;

type GroupBy = keyof typeof GROUPABLE;

export async function salesReport(
  db: Db,
  groupBy: GroupBy[],
  fromDate: Date,
  toDate: Date,
): Promise<Record<string, string | number>[]> {
  if (groupBy.length === 0) throw new Error("Choose at least one grouping");
  const select = groupBy.map((g) => `${GROUPABLE[g]} AS "${g}"`).join(", ");
  const group = groupBy.map((g) => GROUPABLE[g]).join(", ");

  return db.query(
    `SELECT ${select},
            SUM(f.quantity)          AS "units",
            SUM(f.net_amount_cents)  AS "netAmountCents",
            COUNT(DISTINCT f.receipt_number) AS "receipts"
     FROM fact_sales f
     JOIN dim_date d     ON d.date_key = f.date_key
     JOIN dim_product p  ON p.product_key = f.product_key
     JOIN dim_store s    ON s.store_key = f.store_key
     JOIN dim_customer c ON c.customer_key = f.customer_key
     WHERE d.full_date >= $1 AND d.full_date < $2
     GROUP BY ${group}
     ORDER BY ${group}`,
    [fromDate, toDate],
  );
}

// "Units and revenue by category and region for each fiscal quarter of 2025"
declare const warehouse: Db;
const rows = await salesReport(
  warehouse,
  ["fiscalQuarter", "category", "region"],
  new Date("2025-01-01"),
  new Date("2026-01-01"),
);
console.table(rows);
```

那个最初的十一张表的问题，现在是四个每一位分析人员都以同样方式编写的连接。被取消的订单和退货在 ETL 作业中被处理一次，通过事实表的粒度和度量的定义，而不是在每一个查询中。

## 何时使用

- 你正在为报告和分析构建一个数据仓库、数据集市或语义层。
- 用户按许多描述性属性对同样的度量进行切片，并需要答案在各个工具之间保持一致。
- 诸如 Power BI、Tableau 或 Looker 之类的商业智能工具将会查询这些数据；它们是围绕着事实表和维度表设计的。
- 好几个业务过程共享上下文（商品、客户、日期），并且应当可以通过一致性维度进行比较。
- 你希望从一个列式引擎中获得查询性能：在一张[列式](https://en.wikipedia.org/wiki/Column-oriented_DBMS)事实表之上的星型连接正是这些引擎最擅长的事情。

## 何时不使用

- 用于运营型的记录系统。事务处理需要规范化的表、约束和小的写入，而不是宽的反规范化维度。
- 当你需要一个可审计的、忠实于来源的、能吸收频繁的源变更的集成层时。一个[数据保险库](../数据保险库/)或者[数据湖](../数据湖/)中的原始区更合适，星型模式在下游构建。
- 当维度很庞大、层次很深，并且在存储压力下被许多团队共享时。一个[雪花模式](../雪花模式/)可能更容易维护，代价是更多的连接。
- 当工作负载是在原始事件之上的探索性数据科学，而还不存在一个稳定的业务过程或粒度时。
- 当你所需要的只是一个预先计算好的答案时。一个在数据源之上的[物化视图](../物化视图/)可能比一整个维度模型更廉价。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 简单的、可预测的查询：事实通过各自的一个键连接到维度 | 维度中有冗余的属性值，并需要 ETL 来保持它们的一致 |
| 业务用户和 BI 工具很容易理解 | 前期的建模工作：粒度、度量和一致性维度必须达成一致 |
| 快速的聚合，尤其是在列式引擎上 | 对于被建模的过程之外的问题不够灵活 |
| 每一个度量只有一个定义，在加载中被应用一次 | 多对多关系需要桥接表，这会让星型变得复杂 |
| 一致性维度让不同的过程可以被比较 | 维度中的历史需要缓慢变化维技术 |

核心矛盾在于易用性与灵活性之间。一个星型模式把业务含义烘焙进它的结构之中：粒度、度量以及属性层次。这正是让它易于查询并难以误用的原因，也是当业务提出一个模型没有预料到的问题时，让它改变得更慢的原因。通过一次为一个业务过程建模、并在你能负担得起的最原子的粒度上建模来解决这个矛盾，使新的问题通常是在现有事实之上的新的分组，而不是新的模型。

## 实现要点

- **选择最原子的粒度。** 你总是可以聚合一张详细的事实表；你永远无法拆分一张已被聚合的事实表。
- **优先使用可加的度量。** 存储在所有维度上都可以求和的数量和金额。把比率存储为分子和分母，并在查询时计算比率。
- **总是包含一个未知成员。** 在每一个维度中有一个诸如 -1 之类、带有“未知”属性的键，可以防止事实在内连接中消失。
- **构建一个真正的日期维度。** 为几十年生成每天一行，带有财务日历和节假日。它很小，并在每一份报告中都会物有所值。
- **使用代理键。** 它们让数据仓库免受自然键变更的影响，并让[缓慢变化维](../缓慢变化维/)类型 2 成为可能。
- **尽早让维度保持一致。** 在销售、库存和退货之间就一个商品维度达成一致，是一次治理层面的对话；在三个团队构建三个版本之前进行这次对话。
- **规划聚合。** 对于非常大的事实，在更粗的粒度上（按周、按类目、按区域）的聚合表或物化视图可以立即回答常见的问题。

## 已知应用

- Microsoft 推荐把星型模式作为 Power BI 语义模型的基础。
- Kimball Group 构建在星型模式之上的维度建模技术，是很大一部分企业数据仓库的基础。
- 诸如 Snowflake、Amazon Redshift、Google BigQuery 和 Microsoft Fabric 之类的分析型数据库，通常用星型模式为 BI 工作负载建模。
- TPC-DS 决策支持基准使用了一个带有多张事实表的雪花风格的维度模式，这是一个近亲。

## 相关模式

- [雪花模式](../雪花模式/)：把维度规范化为层次结构；更少的冗余值，更多的连接。
- [缓慢变化维](../缓慢变化维/)：处理维度属性随时间变化的技术。
- [反规范化](../反规范化/)：一个星型模式应用于它的维度的一般技术。
- [数据保险库](../数据保险库/)：一个常常在下游为星型模式提供数据的集成层模型。
- [数据湖仓](../数据湖仓/)：一个在开放表格式之上构建星型模式的常见现代平台。
- [数据湖](../数据湖/)：星型模式常常从中派生出来的原始存储。
- [物化视图](../物化视图/)：在一个星型模式之上的预先计算好的聚合，或者是它的一个更轻量的替代方案。

## 参考文献与延伸阅读

- Ralph Kimball 和 Margy Ross，*The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*，第 3 版，Wiley，2013 年。<https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Kimball Group，“Star Schema OLAP Cube”，Kimball Dimensional Modeling Techniques。<https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/star-schema-olap-cube/>
- Kimball Group，“Dimensional Modeling Techniques”。<https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/>
- Microsoft，“Understand star schema and the importance for Power BI”。<https://learn.microsoft.com/en-us/power-bi/guidance/star-schema>
- Ralph Kimball、Margy Ross、Warren Thornthwaite、Joy Mundy 和 Bob Becker，*The Data Warehouse Lifecycle Toolkit*，第 2 版，Wiley，2008 年。
- Christopher Adamson，*Star Schema: The Complete Reference*，McGraw-Hill，2010 年。
- Wikipedia，“Star schema”。<https://en.wikipedia.org/wiki/Star_schema>
- Wikipedia，“Dimensional modeling”。<https://en.wikipedia.org/wiki/Dimensional_modeling>
