---
title: 缓慢变化维
slug: 缓慢变化维
category: data
kind: pattern
summary: 逐个属性地决定一个数据仓库维度如何处理对描述性数据的变更，从覆盖值到保留一个带有生效日期的新的版本化行。
aliases:
  - SCD
  - 类型 2 维度
  - Type 2 Dimension
tags:
  - data-warehousing
  - dimensional-modeling
  - analytics
  - history
related:
  - 星型模式
  - 雪花模式
  - 时态表
  - 双时态数据
  - 变更数据捕获
  - 数据保险库
  - 数据湖仓
---
# 缓慢变化维

## 概要

在一个维度数据仓库中，事实（销售、发货、点击）由维度（客户、商品、门店）来描述。那些描述会变化：客户会搬家，商品会被重新分类，门店会更换经理。一个缓慢变化维（SCD）是这样一种维度，它的行被有意地设计为以一种选定的方式处理这样的变化。最为人所知的技术是类型 1（覆盖属性）、类型 2（添加一个带有生效日期和一个新代理键的新的行版本）以及类型 3（把之前的值保留在一个额外的列中）。

## 别名

SCD。在实践中，人们常常说“类型 2 维度”来指一个保留完整历史的维度，因为类型 2 是迄今为止最常见的历史技术。

## 意图

让分析结果对时间保持诚实，使每一个事实根据对每一个属性的一个有意的选择，要么在事实发生时为真的描述性上下文中被报告，要么在今天的上下文中被报告。

## 问题

一家零售商的数据仓库有一张销售[事实表](https://en.wikipedia.org/wiki/Fact_table)和一个客户[维度](https://en.wikipedia.org/wiki/Dimension_(data_warehouse))，带有诸如姓名、电子邮件、城市、销售区域和会员等级之类的属性。一位区域经理问了一个简单的问题：“西部区域去年的销售额是多少？”

客户 8812 在 7 月之前住在丹佛（西部区域），然后搬到了芝加哥（中部区域）。来自客户关系管理（CRM）系统的每晚加载只是简单地覆盖了这位客户的城市和区域。现在这位客户的所有购买，包括在丹佛度过的八个月，都显示在中部之下。每当一位客户搬走时，西部区域去年的数字就会下降，而中部的数字就会增长。去年的数字会根据你何时运行报告而变化，而没有人能够重现在董事会会议上展示过的数字。

相反的错误也同样真实。当一位客户修正了电子邮件中的一个拼写错误时，没有人希望为这位客户的历史生成一个新的版本；那始终是同一位客户，带着同一个电子邮件。而当市场部门把“Gold”会员等级改名为“Premier”时，他们大概希望所有的历史都显示新的名字。

所以问题不在于是否保留历史，而在于哪些变更在历史上是重要的，以及如何保留。

## 背景与制约因素

- **事实是不可变的，描述则不是。** 一次销售发生在一个时间；客户的属性在之后可能会变化许多次。
- **不同的属性需要不同的处理。** 纠正、改名和现实世界的变化，都以同一个来自数据源的“值不同了”的信号到达。
- **报告必须是可重现的。** 财务和管理层需要去年的数字保持稳定。
- **有些问题想要的是今天的视角。** “按客户当前所在区域统计的销售额”也是一个合理的问题。
- **连接必须保持简单。** 一个[星型模式](../星型模式/)的要点在于，分析人员通过一个键把事实与维度连接起来。
- **维度的大小很重要。** 在一个经常变化的属性上跟踪历史，可能会让一个大型维度中的行数成倍增加。

## 解决方案

把业务对一个实体的标识符（自然键，例如一个 CRM 客户 ID）与数据仓库对它的一个版本的标识符（一个[代理键](https://en.wikipedia.org/wiki/Surrogate_key)，通常是一个整数）分离开来。事实引用在事实发生时为当前版本的那个版本的代理键。然后为每一个属性选择一种变更处理类型：

- **类型 0，保留原始值。** 值在第一次加载之后永远不会改变，例如原始的信用评分或第一次购买的日期。
- **类型 1，覆盖。** 在实体的每一个版本中替换值。历史会以新的值被重述。用于纠正，以及没有人会进行历史分析的属性。
- **类型 2，添加新行。** 让当前的行过期（设置它的结束日期并清除它的当前标志），并插入一个带有新代理键、新值和一个生效日期的新行。旧的事实继续指向旧的行；新的事实指向新的行。
- **类型 3，添加新属性。** 在当前值旁边保留一个“之前的值”列，例如 `current_region` 和 `previous_region`。恰好支持一个层次的“之前与之后”的比较，通常是围绕一次计划好的重组。
- **类型 4，迷你维度。** 把快速变化的属性，例如年龄段或收入段，转移到一个单独的小维度之中，使主维度不会膨胀。
- **类型 6，混合型。** 结合 1、2 和 3：类型 2 的行，外加每一行上的一个类型 1 的“当前值”列，使你可以用一次连接按历史区域或当前区域进行报告。

Kimball 后来的著作还命名了类型 5 和类型 7，它们把一个迷你维度或一条双重连接路径与其他类型结合在一起。

参与者有：

- **源系统**：提供每一个实体的当前状态，通常是一次完整的抽取，或者是来自[变更数据捕获](../变更数据捕获/)的变更记录。
- **维度表**：以代理键为键的行，带有自然键、属性、`valid_from`、`valid_to` 和 `is_current`。
- **维度加载器**：把传入的记录与当前的行进行比较，并为每一个属性应用所选择的类型。
- **事实加载器**：查找其有效期覆盖了事实的事件日期的代理键。

与一张由数据库使用事务时间维护的、运营型的[时态表](../时态表/)相比，一个类型 2 维度是由加载过程维护的，而它的生效日期来自加载过程所决定的任何东西，常常是加载日期，或者是来自数据源的一个业务生效日期。它通常记录一条时间线。如果你需要把一次变更何时为真与数据仓库何时得知它区分开来，那就是[双时态数据](../双时态数据/)。

## 结构

```mermaid
erDiagram
    DIM_CUSTOMER ||--o{ FACT_SALES : "customer_key"
    DIM_CUSTOMER {
        int customer_key PK "surrogate"
        string customer_id "natural key"
        string email "Type 1"
        string city "Type 2"
        string region "Type 2"
        string current_region "Type 1 on all rows (Type 6)"
        date valid_from
        date valid_to
        boolean is_current
    }
    FACT_SALES {
        int date_key
        int customer_key FK
        int product_key
        int amount_cents
    }
```

每一位客户可以有好几个维度行，每个版本一个，它们全部共享自然键。每一次销售恰好引用一个版本。按 `region` 对销售进行分组会给出历史的视角（客户在销售时所在的地方）；按 `current_region` 进行分组会给出今天的视角，而无需对事实表做任何改动。

## 示例

这个 TypeScript 维度加载器运行在一个每晚的抽取、转换和加载（[ETL](https://en.wikipedia.org/wiki/Extract,_transform,_load)）作业之中。城市和区域是类型 2，姓名和电子邮件是类型 1，而 `currentRegion` 是类型 6 的叠加。内存存储让示例保持自包含；在生产环境中，同样的逻辑会变成一个 SQL `MERGE` 或一个 dbt 快照。

```typescript
type IsoDate = string; // "YYYY-MM-DD"
const OPEN_END: IsoDate = "9999-12-31";

interface CustomerSource {
  customerId: string;
  name: string;
  email: string;
  city: string;
  region: string;
}

interface CustomerDimRow extends CustomerSource {
  customerKey: number;
  currentRegion: string;
  validFrom: IsoDate;
  validTo: IsoDate;
  isCurrent: boolean;
}

const TYPE_2_ATTRIBUTES = ["city", "region"] as const;
const TYPE_1_ATTRIBUTES = ["name", "email"] as const;

export class CustomerDimension {
  private rows: CustomerDimRow[] = [];
  private nextKey = 1;

  /** Apply one day's extract. Returns counts for the load audit log. */
  load(extract: CustomerSource[], loadDate: IsoDate): { inserted: number; versioned: number; overwritten: number } {
    let inserted = 0, versioned = 0, overwritten = 0;

    for (const incoming of extract) {
      const current = this.rows.find((r) => r.customerId === incoming.customerId && r.isCurrent);

      if (!current) {
        this.insertVersion(incoming, loadDate);
        inserted++;
        continue;
      }

      const type2Changed = TYPE_2_ATTRIBUTES.some((a) => current[a] !== incoming[a]);
      const type1Changed = TYPE_1_ATTRIBUTES.some((a) => current[a] !== incoming[a]);

      if (type1Changed) {
        // Type 1: correct every version of this customer.
        for (const row of this.versionsOf(incoming.customerId)) {
          for (const a of TYPE_1_ATTRIBUTES) row[a] = incoming[a];
        }
        overwritten++;
      }

      if (type2Changed) {
        current.validTo = loadDate;
        current.isCurrent = false;
        this.insertVersion(incoming, loadDate);
        // Type 6 overlay: every version learns the latest region.
        for (const row of this.versionsOf(incoming.customerId)) row.currentRegion = incoming.region;
        versioned++;
      }
    }
    return { inserted, versioned, overwritten };
  }

  /** Surrogate key for the version in effect on the fact's date. */
  keyFor(customerId: string, eventDate: IsoDate): number {
    const row = this.rows.find(
      (r) => r.customerId === customerId && r.validFrom <= eventDate && eventDate < r.validTo,
    );
    if (!row) throw new Error(`No customer version for ${customerId} on ${eventDate}`);
    return row.customerKey;
  }

  byKey(customerKey: number): CustomerDimRow | undefined {
    return this.rows.find((r) => r.customerKey === customerKey);
  }

  private versionsOf(customerId: string): CustomerDimRow[] {
    return this.rows.filter((r) => r.customerId === customerId);
  }

  private insertVersion(source: CustomerSource, from: IsoDate): void {
    this.rows.push({
      ...source,
      customerKey: this.nextKey++,
      currentRegion: source.region,
      validFrom: from,
      validTo: OPEN_END,
      isCurrent: true,
    });
  }
}
```

事实加载器按事件日期解析代理键，然后报告可以选择历史的视角或当前的视角。

```typescript
interface SaleFact { customerKey: number; saleDate: IsoDate; amountCents: number }

const customers = new CustomerDimension();
customers.load(
  [{ customerId: "C-8812", name: "Ana Ruiz", email: "ana@example.com", city: "Denver", region: "West" }],
  "2025-01-01",
);
customers.load(
  [{ customerId: "C-8812", name: "Ana Ruiz", email: "ana.ruiz@example.com", city: "Chicago", region: "Central" }],
  "2025-07-15",
);

const sales: SaleFact[] = [
  { saleDate: "2025-03-02", amountCents: 12_000 },
  { saleDate: "2025-09-18", amountCents: 8_500 },
].map((s) => ({ ...s, customerKey: customers.keyFor("C-8812", s.saleDate) }));

function totalsBy(view: "region" | "currentRegion"): Map<string, number> {
  const totals = new Map<string, number>();
  for (const sale of sales) {
    const region = customers.byKey(sale.customerKey)![view];
    totals.set(region, (totals.get(region) ?? 0) + sale.amountCents);
  }
  return totals;
}

console.log(totalsBy("region"));        // Map { "West" => 12000, "Central" => 8500 }
console.log(totalsBy("currentRegion")); // Map { "Central" => 20500 }
console.log(customers.byKey(1)?.email); // "ana.ruiz@example.com": Type 1 corrected history too
```

3 月份的那次销售永远留在西部区域，所以去年的区域报告是稳定的。电子邮件的变更没有创建一个新的版本；它只是纠正了两行。而类型 6 的列让同一张事实表可以回答“我们的客户现在在哪里？”，而无需第二个模型。

## 何时使用

- 分析人员按会随着时间变化的描述性属性对事实进行切片，而历史上下文会改变答案。
- 报告必须在源系统已经向前推进之后仍然是可重现的。
- 你正在构建一个[星型模式](../星型模式/)或类似的维度模型，并需要一种标准的、被广泛理解的方式来为维度行设置版本。
- 源系统只保留当前的状态，所以数据仓库是历史唯一可以存在的地方。
- 你需要从同样的事实中同时得到“当时的样子”和“现在的样子”的分组（类型 6）。

## 何时不使用

- 没有人会对这个属性进行历史分析。类型 1 的覆盖更简单，并让维度保持很小。
- 属性变化得非常频繁，例如一个不断变化的账户余额或者一个 Web 会话的页面。那是一个事实或一个迷你维度（类型 4），而不是一个类型 2 的属性。
- 运营型应用程序需要为交易、审计或争议保留历史。改为在运营数据库中使用一张[时态表](../时态表/)或者[双时态数据](../双时态数据/)。
- 你需要把对历史的纠正与真正的变化分开记录，并进行“截至某时所知”的报告。仅靠类型 2 无法表达这一点；一个双时态模型可以。
- 你的原始集成层必须在应用任何业务规则之前，为了审计而保留每一次源变更。一个[数据保险库](../数据保险库/)卫星或者一个原始的变更日志更合适，再在其上构建 SCD。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 事实在它们发生时为真的上下文中被报告 | 类型 2 维度随着每一次被跟踪的变更而增长 |
| 历史报告保持稳定并且可重现 | 事实加载需要一次按日期范围的查找，而不是一次简单的键匹配 |
| 连接保持简单：每一个事实一个代理键 | 统计不同的实体需要使用自然键，而不是代理键 |
| 按属性的选择与业务含义相匹配 | 选错类型会悄无声息地重述历史或者让表膨胀 |
| 被主流工具支持的知名技术 | 迟到的事实和回溯日期的变更会让生效日期变得复杂 |

核心矛盾在于历史准确性与简单性之间。你添加的每一个类型 2 属性都会让某份报告更真实，并让每一个查询略微更难：计数必须使用自然键，连接必须理解当前标志，而维度会增长。与将会阅读报告的业务所有者一起为每一个属性决定类型，把这些决定写下来，并抵制在没有人问过的属性上跟踪历史。

## 实现要点

- **使用一个变更哈希。** 比较存储在每一行上的、类型 2 属性的一个哈希值，在大型加载中比逐列比较更快，也更不容易出错。
- **有意地挑选生效日期。** 加载日期很简单，但可能会错误地归属那些发生在真正的变更与加载之间的事实。当数据源中存在一个业务生效日期时，优先使用它。
- **处理迟到的事实。** 一个日期早于当前版本的事实必须查找在它的事件日期有效的版本，这就是为什么查找使用日期范围而不是 `is_current`。
- **处理迟到的维度成员。** 如果一个事实针对一位维度尚未见过的客户到达，就插入一个“推断出来的”占位行，并在详情到达时在原地更新它。
- **让两种结束约定保持一致。** 使用半开范围（`valid_from <= d < valid_to`）以及一个固定的遥远未来的结束日期，永远不要使用 `NULL`，以让范围连接保持简单。
- **用自然键计数。** “有多少位客户在 2025 年进行了购买”必须统计不同的 `customer_id`，而不是 `customer_key`。
- **让工具完成管道工作。** 许多转换工具直接实现了类型 2，这减少了手工编写的合并逻辑。

## 已知应用

- dbt 的快照在可变的源表上实现了类型 2 的历史，自动添加有效期列。
- SQL Server Integration Services（SSIS）长期以来一直附带一个 Slowly Changing Dimension 转换。
- Microsoft 关于星型模式的 Power BI 指南讨论了类型 1 和类型 2 的缓慢变化维。
- 零售、银行、保险和医疗保健领域的 Kimball 风格的数据仓库，例行地使用类型 2 的客户、商品和服务提供者维度。

## 相关模式

- [星型模式](../星型模式/)：其维度由 SCD 技术维护的维度模型。
- [雪花模式](../雪花模式/)：规范化的维度，其中版本控制必须在好几张表之间进行协调。
- [时态表](../时态表/)：按事务时间的、由数据库维护的运营型历史，而不是由加载过程维护的生效日期。
- [双时态数据](../双时态数据/)：两条时间线，用于纠正必须与真正的变化区分开来的情况。
- [变更数据捕获](../变更数据捕获/)：一个精确的源变更数据源，它让类型 2 的生效日期更准确。
- [数据保险库](../数据保险库/)：在卫星中保留原始的、只插入的历史，SCD 维度常常由此派生出来。
- [数据湖仓](../数据湖仓/)：维度模型及其历史的一个常见的现代归宿。

## 参考文献与延伸阅读

- Ralph Kimball 和 Margy Ross，*The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*，第 3 版，Wiley，2013 年。SCD 类型 0 到 7 的标准参考书。<https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Ralph Kimball，“Slowly Changing Dimensions”，Kimball Group，2008 年。<https://www.kimballgroup.com/2008/08/slowly-changing-dimensions/>
- Kimball Group，“Type 2: Add New Row”，Kimball Dimensional Modeling Techniques。<https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/type-2/>
- Kimball Group，“Dimensional Modeling Techniques”。<https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/kimball-techniques/dimensional-modeling-techniques/>
- dbt 文档，“Snapshots”。<https://docs.getdbt.com/docs/build/snapshots>
- Microsoft，“Understand star schema and the importance for Power BI”。<https://learn.microsoft.com/en-us/power-bi/guidance/star-schema>
- Wikipedia，“Slowly changing dimension”。<https://en.wikipedia.org/wiki/Slowly_changing_dimension>
