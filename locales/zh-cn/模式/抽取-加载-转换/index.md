---
title: 抽取、加载、转换
slug: 抽取-加载-转换
category: data
kind: pattern
summary: 首先把原始的源数据复制到目标平台之中，然后在那里使用目标自己的计算资源和带版本的转换代码对它进行转换。
aliases:
  - ELT
tags:
  - data-pipelines
  - data-warehousing
  - analytics-engineering
  - cloud
related:
  - 抽取-转换-加载
  - 数据湖
  - 数据湖仓
  - 奖牌架构
  - 变更数据捕获
  - 星型模式
  - 物化视图
  - 流处理
---
# 抽取、加载、转换

## 概要

抽取、加载、转换（ELT）对经典的管道进行了重新排序：你从数据源中抽取数据，并基本上原样地把它加载到目标之中，然后在目标之内运行转换，通常是以 SQL 的形式，在原始表之上构建经过清洗和建模的表。原始数据仍然可用，所以你可以在之后修改或添加模型，而无需回到数据源。ELT 之所以成为云数据仓库和湖仓的默认做法，是因为它们的存储很廉价，而它们的计算是弹性的。

## 别名

ELT。有些团队把数据仓库之内的转换工作称为“分析工程”（analytics engineering），这个名字来自围绕着诸如 dbt 之类的工具而成长起来的那个角色。

## 意图

把获取数据与决定它意味着什么解耦，使摄取是简单的、通用的，而所有的业务逻辑都作为带版本的、可测试的转换存在，并在数据已经所在的地方运行。

## 问题

一家订阅软件公司运行着一个每晚的[抽取、转换、加载](../抽取-转换-加载/)作业。一个 Python 服务从计费系统和产品数据库中抽取客户、订阅和发票，在一台专门的服务器上连接并清洗它们，并把一张完成的 `monthly_recurring_revenue` 表加载到数据仓库之中。

它在一段时间内是有效的。然后增长团队希望按获客渠道细分 MRR，而获客渠道存在于市场工具之中，从未被抽取过。财务团队发现，这个作业六个月来一直把暂停的订阅当作已流失的订阅来处理，并希望纠正历史。这两个请求都意味着要修改只有一名工程师理解的 Python 代码，添加一个新的抽取，并通过从严格限流的计费 API 中重新读取半年的数据来进行回填。确切地知道自己想要什么的分析人员可以在一个下午之内写出 SQL，但他们没有可以在其上运行它的原始数据：数据仓库只持有最终的表。

数据仓库有足够多的计算资源来完成这些连接。约束在于原始数据从未到达它，而逻辑存在于分析人员无法触及的地方。

## 背景与制约因素

- **目标的计算是弹性的，并且足够廉价。** 现代的列式数据仓库和湖仓可以为繁重的 SQL 进行横向扩展。
- **存储很便宜。** 保留每一张源表的原始副本是负担得起的。
- **需求变化得比管道更快。** 新的问题需要还没有人建模过的数据。
- **分析人员了解 SQL 和业务。** 让他们拥有转换可以消除一次交接。
- **治理仍然很重要。** 目标中的原始数据包括个人数据，必须受到访问控制。
- **不受控制的 SQL 会蔓延。** 没有结构，数百个临时视图会以没有文档记录的方式互相依赖。

## 解决方案

把管道拆分为两个松散耦合的部分。

- **抽取和加载（EL）。** 通用的连接器把源表、API 响应或事件流复制到目标的一个原始区域之中，只做最少的修改：没有业务逻辑，只有类型映射以及诸如加载时间和来源之类的元数据。加载是只追加的，或者按主键进行合并，常常由[变更数据捕获](../变更数据捕获/)提供数据。
- **转换（T）。** 一组转换模型，每一个都是一个 SQL 查询（或者数据框代码），它读取原始数据或更早的模型，并物化出一张表或一个视图。模型构成一个[有向无环图](https://en.wikipedia.org/wiki/Directed_acyclic_graph)。它们受版本控制、经过代码审查、用数据断言进行测试，并由一个编排器在目标之内运行。

模型通常是分层的：*暂存*模型对原始列进行重命名并标注类型，与数据源一一对应；*中间*模型进行连接并应用业务规则；*集市*模型呈现完成的事实和维度，常常是一个[星型模式](../星型模式/)。同样的分层在[奖牌架构](../奖牌架构/)中被称为铜、银和金。

参与者有源连接器、原始区、转换模型、数据测试、按依赖顺序运行模型的编排器，以及读取集市的消费者。因为原始数据被保留了下来，所以一次逻辑变更是一次代码变更，然后重建受影响的模型，而不是一次重新抽取。

## 结构

```mermaid
flowchart LR
    B[Billing API] --> EL[Extract and load connectors]
    P[(Product DB)] --> EL
    M[Marketing tool] --> EL
    subgraph Warehouse
        EL --> RAW[(raw.*)]
        RAW --> STG[staging models]
        STG --> INT[intermediate models]
        INT --> MART[(marts: fct_mrr, dim_customer)]
        TEST[data tests] -.assert.-> STG
        TEST -.assert.-> MART
    end
    MART --> BI[Dashboards and notebooks]
```

连接器在没有任何业务逻辑的情况下落入原始数据。在那条线之后的一切都在数据仓库之中发生：暂存模型规范化名称和类型，中间模型应用规则，而集市服务于消费者。测试在每一层之后运行，而一次失败会阻止下游的模型在坏的数据之上被重建。

## 示例

下面的 TypeScript 展示了两个部分。一个通用的加载器带着加载元数据落入原始的 JSON 行。然后一个小的运行器在数据仓库之内按依赖顺序执行 SQL 模型，并在每一个模型之后运行数据测试。真实的团队常常使用一个诸如 dbt 之类的工具来完成第二部分；这段代码展示了这样一个工具做了什么。

```typescript
interface Warehouse {
  execute(sql: string, params?: unknown[]): Promise<void>;
  queryScalar<T>(sql: string): Promise<T>;
}

// Extract and load: no business logic, only metadata.
export async function loadRaw(wh: Warehouse, source: string, table: string, records: object[]): Promise<number> {
  if (records.length === 0) return 0;
  const loadedAt = new Date().toISOString();
  const rows = records.map((r) => [JSON.stringify(r), source, loadedAt]);
  await wh.execute(
    `insert into raw.${table} (payload, _source, _loaded_at)
     select parse_json(column1), column2, column3::timestamp_tz
     from values ${rows.map(() => "(?, ?, ?)").join(", ")}`,
    rows.flat(),
  );
  return rows.length;
}

interface Model {
  name: string;               // schema-qualified target, for example "marts.fct_mrr"
  dependsOn: string[];
  sql: string;                // a select statement
  tests: { description: string; failingRowsSql: string }[];
}

const models: Model[] = [
  {
    name: "staging.stg_subscriptions",
    dependsOn: [],
    sql: `select payload:id::string as subscription_id,
                  payload:customer::string as customer_id,
                  payload:status::string as status,
                  payload:plan_amount_cents::int as amount_cents,
                  payload:interval::string as billing_interval,
                  _loaded_at
           from raw.billing_subscriptions
           qualify row_number() over (partition by payload:id order by _loaded_at desc) = 1`,
    tests: [{ description: "subscription_id is unique and not null",
      failingRowsSql: "select subscription_id from staging.stg_subscriptions group by 1 having count(*) > 1 or subscription_id is null" }],
  },
  {
    name: "marts.fct_mrr",
    dependsOn: ["staging.stg_subscriptions"],
    // Paused subscriptions are not churned: fixed here, and history rebuilds from raw.
    sql: `select customer_id,
                  sum(case billing_interval when 'year' then amount_cents / 12 else amount_cents end) as mrr_cents
           from staging.stg_subscriptions
           where status in ('active', 'past_due', 'paused')
           group by customer_id`,
    tests: [{ description: "mrr is never negative",
      failingRowsSql: "select * from marts.fct_mrr where mrr_cents < 0" }],
  },
];

function topologicalOrder(all: Model[]): Model[] {
  const byName = new Map(all.map((m) => [m.name, m]));
  const done = new Set<string>();
  const visiting = new Set<string>();
  const order: Model[] = [];
  const visit = (m: Model): void => {
    if (done.has(m.name)) return;
    if (visiting.has(m.name)) throw new Error(`cycle at ${m.name}`);
    visiting.add(m.name);
    for (const dep of m.dependsOn) {
      const d = byName.get(dep);
      if (!d) throw new Error(`${m.name} depends on unknown model ${dep}`);
      visit(d);
    }
    visiting.delete(m.name);
    done.add(m.name);
    order.push(m);
  };
  all.forEach(visit);
  return order;
}

export async function runTransformations(wh: Warehouse, all: Model[]): Promise<void> {
  for (const model of topologicalOrder(all)) {
    // Build in a temporary table, test it, then swap, so readers never see a broken model.
    const tmp = `${model.name}__next`;
    await wh.execute(`create or replace table ${tmp} as ${model.sql}`);
    for (const test of model.tests) {
      const failing = await wh.queryScalar<number>(
        `select count(*) from (${test.failingRowsSql.replaceAll(model.name, tmp)})`);
      if (failing > 0) throw new Error(`${model.name}: test failed (${test.description}), ${failing} rows`);
    }
    await wh.execute(`create table if not exists ${model.name} like ${tmp}`); // first run
    await wh.execute(`alter table ${tmp} swap with ${model.name}`);
  }
}

// Usage in a scheduled job
declare const warehouse: Warehouse;
declare function fetchSubscriptionsChangedSince(since: string): Promise<object[]>;

const changed = await fetchSubscriptionsChangedSince("2026-12-10T00:00:00Z");
await loadRaw(warehouse, "billing-api", "billing_subscriptions", changed);
await runTransformations(warehouse, models);
```

加载器对订阅一无所知，这就是为什么一个连接器可以服务于几十个数据源。所有的含义都存在于模型之中：暂停订阅的修复是对 `marts.fct_mrr` 的一行修改，像任何代码一样被审查，而下一次运行会根据已经在数据仓库之中的原始数据重建历史。所展示的 SQL 方言类似于 Snowflake 的；在 BigQuery、Redshift、Databricks SQL 或 DuckDB 上，形态是相同的。测试运行器把模型的名字换成它的临时表，这是一个真正的工具会用正确的引用来处理的简化。

## 何时使用

- 你的目标是一个可以廉价地存储原始数据、并能为转换扩展计算的云数据仓库或湖仓。
- 需求经常变化，而你希望根据已经加载的数据回答新的问题，而不是构建新的抽取。
- 了解 SQL 的分析人员或分析工程师应当拥有业务逻辑，并带有代码审查和测试。
- 你需要在逻辑变更之后重建历史，而无需重新读取被限流的或缓慢的数据源。
- 你用现成的连接器摄取许多数据源，并希望摄取保持通用。

## 何时不使用

- 法规或合同禁止在分析平台中存储某些原始数据；在加载之前对它们进行脱敏或丢弃，这至少对于那些字段来说就是 [抽取、转换、加载](../抽取-转换-加载/)。
- 目标无法转换数据，或者它的计算资源稀缺，并与对延迟敏感的工作负载共享。
- 转换需要 SQL 难以表达的逻辑，例如解析二进制格式或者逐行调用机器学习模型；在加载之前或者在一个单独的引擎中完成这些工作。
- 你需要派生数据有亚秒级的新鲜度；使用[流处理](../流处理/)，可能再把它的输出加载到数据仓库之中。
- 数据量非常小，在一个运营副本上的几个视图就可以了。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 原始数据被保留了下来，所以新的模型和回填不需要重新抽取 | 原始数据，包括个人数据，现在存在于目标之中，并且必须被治理 |
| 摄取是通用的、简单的；逻辑存在于一个地方 | 粗心的模型会让数据仓库的计算账单迅速增长 |
| 转换是 SQL，受版本控制、经过审查和测试 | 没有血缘工具，大型的模型图会变得难以理解 |
| 使用目标的可扩展引擎，而不是一台单独的服务器 | 把转换代码与一个平台的 SQL 方言耦合在一起 |
| 分析人员可以直接拥有和修改业务逻辑 | 坏的数据在被检查之前就落地了，所以测试必须把守集市 |

核心矛盾在于灵活性与控制之间。ELT 让每一个选项都保持开放：原始数据就在那里，而任何懂 SQL 的人都可以在其上进行构建。同样的开放性意味着原始的、未经验证的、可能敏感的数据存在于你的分析平台之中，而转换代码可能会蔓延。答案是保留 ELT 的灵活性，但增加结构：对原始模式的受限访问、一个分层的模型图、阻止晋升的测试，以及按模型进行的成本监控。

## 实现要点

- **让加载器保持简单。** 一旦一个连接器开始应用业务规则，你就有了两个需要查找逻辑的地方。
- **记录加载元数据。** `_source` 和 `_loaded_at` 列让去重、调试和增量模型成为可能。
- **在暂存层中去重。** 加载常常是至少一次的；在暂存层中为每个键挑选最新的版本。
- **限制对原始模式的访问。** 只有管道和少数几名工程师应当读取 `raw.*`；消费者读取集市。
- **对大型的表使用增量模型。** 每晚重建一张十亿行的事实表是浪费的；只处理新的分区，并定期安排完整的重建。
- **在替换之前进行测试。** 唯一性、非空、参照和可接受值测试应当阻止一个模型替换当前的版本。
- **关注账单。** 为每一个模型的查询打上标签，并定期审查最昂贵的那些。

## 已知应用

- dbt（data build tool）推广了基于 SQL 的、受版本控制的、带有测试和文档的 ELT 模型。
- 诸如 Fivetran 和 Airbyte 之类的托管连接器为数百个数据源实现了抽取和加载的那一半。
- 包括 Snowflake、Google BigQuery、Amazon Redshift 和 Databricks SQL 在内的云数据仓库是常见的 ELT 目标。
- Microsoft Fabric 和 Azure Synapse Analytics 记录了加载到一个数据湖或数据仓库、并用 SQL 或 Spark 进行转换的 ELT 管道。

## 相关模式

- [抽取、转换、加载](../抽取-转换-加载/)：最初的顺序，它在加载之前进行转换；当原始数据绝不能到达目标时选择它。
- [奖牌架构](../奖牌架构/)：在湖仓上进行 ELT 的一种分层约定（铜、银、金）。
- [数据湖](../数据湖/)和[数据湖仓](../数据湖仓/)：廉价地存储原始数据的常见 ELT 目标。
- [变更数据捕获](../变更数据捕获/)：一种持续地为加载步骤提供数据的低影响方式。
- [星型模式](../星型模式/)：ELT 集市模型的一种常见形态。
- [物化视图](../物化视图/)：每一个 ELT 模型实际上就是一个物化视图，在数据仓库之内被物化。
- [流处理](../流处理/)：当批处理 ELT 的新鲜度不够时的替代方案。

## 参考文献与延伸阅读

- Joe Reis 和 Matt Housley，*Fundamentals of Data Engineering*，O'Reilly Media，2022 年，其中深入地比较了 ETL 和 ELT。<https://www.oreilly.com/library/view/fundamentals-of-data-engineering/9781098108298/>
- dbt Labs，“What is dbt?”，dbt 文档。<https://docs.getdbt.com/docs/introduction>
- Microsoft，“Extract, transform, load (ETL)”，Azure 架构中心，其中也介绍了 ELT。<https://learn.microsoft.com/en-us/azure/architecture/data-guide/relational-data/etl>
- Ralph Kimball 和 Margy Ross，*The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*，第 3 版，Wiley，2013 年，关于 ELT 仍然依赖的集市层建模。<https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 10 章“Batch Processing”。<https://dataintensive.net/>
- Wikipedia，“Extract, load, transform”。<https://en.wikipedia.org/wiki/Extract,_load,_transform>
- Wikipedia，“Extract, transform, load”。<https://en.wikipedia.org/wiki/Extract,_transform,_load>
