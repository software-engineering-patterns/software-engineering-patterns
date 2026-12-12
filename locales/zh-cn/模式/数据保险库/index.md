---
title: 数据保险库
slug: 数据保险库
category: data
kind: pattern
summary: 一种数据仓库建模方法，它把业务键（中心）、关系（链接）和描述性历史（卫星）分离到只插入的表中，使许多数据源可以在无需重新建模的情况下被集成和审计。
aliases:
  - Data Vault 建模
  - Data Vault 2.0
  - Data Vault modeling
tags:
  - data-warehousing
  - data-modeling
  - auditability
  - integration
related:
  - 星型模式
  - 雪花模式
  - 缓慢变化维
  - 双时态数据
  - 抽取-加载-转换
  - 变更数据捕获
  - 奖牌架构
  - 数据湖仓
---
# 数据保险库

## 概要

数据保险库（Data Vault）是一种为一个企业[数据仓库](https://en.wikipedia.org/wiki/Data_warehouse)的集成层建模的方式。它把每一个业务概念拆分为三种表：持有业务键的中心（hub）、持有键之间关系的链接（link），以及持有描述性属性及其完整变更历史的卫星（satellite）。这三种表都是只插入的，所以保险库保留了来自每一个数据源的每一条记录的每一个版本，而添加一个新的数据源意味着添加表，而不是修改现有的表。

## 别名

Data Vault 建模（Data Vault modeling）；Data Vault 2.0 指的是修订后的方法，它增加了哈希键、原始保险库与业务保险库的划分，以及规定的加载和项目实践。

## 意图

把来自许多不断变化的源系统的数据集成到一个历史化的、可审计的存储之中，它可以在不重写已经加载的内容的情况下吸收新的数据源和变更后的业务规则，并且可以在任何时候根据它重建对查询友好的数据集市。

## 问题

一家保险公司的保单在一个大型机系统中，理赔在一个商业理赔软件包中，客户在通过一次收购继承而来的两个 CRM 中，而支付在一个云计费服务中。分析团队直接根据这些数据源构建了一个[星型模式](../星型模式/)。每当一个数据源发生变化（理赔供应商添加了一种保障类型，第二个 CRM 被迁移，财务重新定义了“有效保单”），维度表和事实表都必须被重新设计和重新加载。每当为了省事而选择了一次类型 1 的覆盖时，历史就会消失。当一位审计人员问“数据仓库在 3 月 3 日说这份保单的保费是多少，又是哪个系统这样说的？”时，没有人能够回答。

根本问题在于，一个星型模式混合了三种以不同速率变化的东西：业务实体的身份（一个保单号很少改变含义）、它们之间的关系（一份保单属于一位客户），以及应用于它们的描述性属性和业务规则（保费、状态、风险等级）。把它们结合在一张表中，意味着对其中任何一个的变更都会触及一切。

## 背景与制约因素

- **许多数据源，重叠的实体。** 同一位客户以不同的键和相互冲突的属性出现在好几个系统之中。
- **数据源和规则不断变化。** 新的系统到来，旧的系统退役，而业务指标的定义也在变化。
- **可审计性。** 受监管的行业必须表明加载了什么、在什么时候、从哪里加载，并且必须能够重现过去的报告。
- **加载的并行性。** 大量的数据和许多数据源推动着可以独立运行、无需为了代理键而互相等待的加载。
- **查询的可用性。** 分析人员需要简单的、快速的结构，而一个高度规范化的集成模型并不是这样的结构。
- **团队的代价。** 更多的表和更多的建模规则需要工具、自动化和培训才能保持可控。

## 解决方案

用三种表类型对集成层进行建模，每一种都只有一项工作，并且永远不要更新或删除其中的行。

- **中心**：一个核心概念的每一个唯一业务键一行（客户号、保单号、订单号）。列：业务键、作为中心的键的它的一个哈希值、一个加载时间戳以及记录来源。中心回答“存在哪些实体？”
- **链接**：中心键的每一个唯一关联一行（客户持有保单、针对保单的理赔）。列：一个根据参与的业务键计算出来的哈希键、中心哈希键、加载时间戳以及记录来源。链接回答“哪些实体是相关的？”，并且总是多对多的，所以基数的变化永远不会迫使重新建模。
- **卫星**：恰好一个中心或链接的描述性属性，带有历史。列：父级哈希键、加载时间戳（两者一起构成主键）、一个针对属性的“哈希差异”、记录来源以及属性。只有当哈希差异发生变化时，才会插入一个新行。通常每一个源系统和变化速率一个卫星，所以新的数据源会添加卫星，而不是修改现有的卫星。

Data Vault 2.0 通过对规范化的业务键进行[哈希](https://en.wikipedia.org/wiki/Hash_function)来计算键，而不是从序列中获取[代理键](https://en.wikipedia.org/wiki/Surrogate_key)。因为任何加载器都可以自己计算出一个键，所以不同数据源的中心、链接和卫星可以并行地加载。

保险库通常被划分为一个**原始保险库**，它存储没有应用任何业务规则的源数据，以及一个**业务保险库**，它添加派生的卫星、用于去重客户的同一性链接，以及让查询更廉价的时间点表和桥接表。在下游，**信息集市**（常常是星型模式或[雪花模式](../雪花模式/)）被构建为保险库之上的视图或表，并且可以在报告需求变化时被删除并重建。

## 结构

```mermaid
erDiagram
    HUB_CUSTOMER ||--o{ LNK_CUSTOMER_POLICY : "participates in"
    HUB_POLICY ||--o{ LNK_CUSTOMER_POLICY : "participates in"
    HUB_CUSTOMER ||--o{ SAT_CUSTOMER_CRM : "described by"
    HUB_POLICY ||--o{ SAT_POLICY_MAINFRAME : "described by"
    LNK_CUSTOMER_POLICY ||--o{ SAT_CUSTOMER_POLICY_ROLE : "described by"
    HUB_CUSTOMER {
        char customer_hk
        string customer_number
        timestamp load_ts
        string record_source
    }
    LNK_CUSTOMER_POLICY {
        char customer_policy_hk
        char customer_hk
        char policy_hk
        timestamp load_ts
        string record_source
    }
    SAT_POLICY_MAINFRAME {
        char policy_hk
        timestamp load_ts
        char hash_diff
        string status
        decimal annual_premium
    }
```

中心位于每一个业务概念的中心，除了身份之外什么都不包含。链接连接中心，除了关联之外什么都不包含。卫星挂在中心或链接上，携带一切描述性的东西，每一次变更一个历史化的行。读取一份保单当前的保费意味着把保单中心连接到它的卫星，并挑选最新的加载时间戳；读取“截至 3 月 3 日”的保费则意味着挑选在那个时间或之前的最新的行。

## 示例

这个 TypeScript 加载器接受来自保单管理系统的暂存行，并把它们写入一个中心、一个链接和一个卫星。它计算哈希键和哈希差异，只在键是新的时候插入中心和链接，并且只在属性自最新版本以来发生了变化时插入一个卫星行。每一条语句都是一次插入：没有任何东西被更新。

```typescript
import { createHash } from "node:crypto";

interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

interface StagedPolicy {
  policyNumber: string;
  customerNumber: string;
  status: "quoted" | "active" | "lapsed" | "canceled";
  annualPremium: number;
  currency: string;
}

const RECORD_SOURCE = "policy-admin.mainframe";

// Normalize business keys before hashing so " p-001 " and "P-001" match.
const normalizeKey = (key: string): string => key.trim().toUpperCase();

function hashKey(...businessKeys: string[]): string {
  return createHash("sha256").update(businessKeys.map(normalizeKey).join("||")).digest("hex");
}

function hashDiff(attributes: Record<string, string | number>): string {
  const canonical = Object.keys(attributes)
    .sort()
    .map((k) => `${k}=${String(attributes[k]).trim()}`)
    .join("||");
  return createHash("sha256").update(canonical).digest("hex");
}

class PolicyVaultLoader {
  constructor(private readonly db: Sql) {}

  async load(batch: readonly StagedPolicy[], loadTs: Date): Promise<void> {
    for (const row of batch) {
      const policyHk = hashKey(row.policyNumber);
      const customerHk = hashKey(row.customerNumber);
      const linkHk = hashKey(row.customerNumber, row.policyNumber);

      await this.insertHub("hub_policy", "policy_hk", "policy_number", policyHk, row.policyNumber, loadTs);
      await this.insertHub("hub_customer", "customer_hk", "customer_number", customerHk, row.customerNumber, loadTs);

      await this.db.query(
        `INSERT INTO lnk_customer_policy (customer_policy_hk, customer_hk, policy_hk, load_ts, record_source)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (customer_policy_hk) DO NOTHING`,
        [linkHk, customerHk, policyHk, loadTs, RECORD_SOURCE],
      );

      await this.insertSatelliteIfChanged(policyHk, row, loadTs);
    }
  }

  private async insertHub(
    table: "hub_policy" | "hub_customer",
    hkColumn: string,
    bkColumn: string,
    hk: string,
    businessKey: string,
    loadTs: Date,
  ): Promise<void> {
    await this.db.query(
      `INSERT INTO ${table} (${hkColumn}, ${bkColumn}, load_ts, record_source)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (${hkColumn}) DO NOTHING`,
      [hk, normalizeKey(businessKey), loadTs, RECORD_SOURCE],
    );
  }

  private async insertSatelliteIfChanged(policyHk: string, row: StagedPolicy, loadTs: Date) {
    const diff = hashDiff({
      status: row.status,
      annual_premium: row.annualPremium.toFixed(2),
      currency: row.currency,
    });
    // Insert only if the latest version differs; the vault keeps every change.
    await this.db.query(
      `INSERT INTO sat_policy_mainframe
         (policy_hk, load_ts, hash_diff, record_source, status, annual_premium, currency)
       SELECT $1, $2, $3, $4, $5, $6, $7
       WHERE NOT EXISTS (
         SELECT 1 FROM (
           SELECT hash_diff FROM sat_policy_mainframe
           WHERE policy_hk = $1
           ORDER BY load_ts DESC
           LIMIT 1
         ) latest
         WHERE latest.hash_diff = $3
       )`,
      [policyHk, loadTs, diff, RECORD_SOURCE, row.status, row.annualPremium, row.currency],
    );
  }
}

// Usage: an hourly job over the staging area.
async function loadPolicies(db: Sql, staged: readonly StagedPolicy[]) {
  const loader = new PolicyVaultLoader(db);
  await loader.load(staged, new Date());

  // An information mart is just a query over the vault, here "premium as of" a date.
  return db.query<{ policy_number: string; status: string; annual_premium: string }>(
    `SELECT h.policy_number, s.status, s.annual_premium
     FROM hub_policy h
     JOIN LATERAL (
       SELECT status, annual_premium FROM sat_policy_mainframe
       WHERE policy_hk = h.policy_hk AND load_ts <= $1
       ORDER BY load_ts DESC LIMIT 1
     ) s ON true`,
    [new Date("2026-03-03T23:59:59Z")],
  );
}
```

代码的三个性质承载了这个模式。键来自哈希，所以中心、链接和卫星的插入对序列没有顺序依赖，并且可以作为单独的并行作业运行。每一张表都恰好只有一种内容。而且重新运行是安全的：把同一个批次加载两次不会插入任何新的东西，这让加载器是[幂等的](https://en.wikipedia.org/wiki/Idempotence)。

## 何时使用

- 你把许多运营数据源，带有重叠的实体和频繁的源变更，集成到一个企业数据仓库之中。
- 法规或内部审计要求带有可追溯到源记录和加载时间的完整历史。
- 业务规则尚未确定或存在争议，而你希望在任何人决定如何解释它之前就存储原始的历史。
- 好几个团队并行地加载不同的数据源，并且不能在共享的代理键序列上互相阻塞。
- 你可以在自动化（根据元数据生成代码）上进行投入，因为手工编写数百个中心、链接和卫星加载器是不可持续的。

## 何时不使用

- 你有一两个稳定的数据源和少数几份报告。一个直接根据数据源构建的[星型模式](../星型模式/)要廉价得多。
- 团队中没有人了解这种方法，也没有工具。一个只应用了一半的保险库，其中偷偷混入了更新、卫星的粒度混杂，比一个保险库或一个普通的维度模型都更糟。
- 用户需要直接查询集成层。保险库查询需要许多连接和时间点逻辑；首先构建数据集市。
- 你的平台已经为你提供了廉价的不可变历史（例如一个[数据湖仓](../数据湖仓/)中的表快照），而你的审计人员对原始的源副本加上[变更数据捕获](../变更数据捕获/)日志感到满意。
- 延迟目标是秒级的。保险库加载和数据集市构建通常是批处理或微批处理的。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 新的数据源会添加表，而不改变现有的表 | 比一个维度模型多得多的表，以及多得多的连接 |
| 只插入的历史给出了一份完整的审计轨迹 | 对查询不友好；需要在其之上构建数据集市、时间点表或桥接表 |
| 哈希键允许并行的、独立的加载 | 哈希冲突、键的规范化以及哈希差异的设计需要小心 |
| 原始的历史在业务规则的变更中幸存下来，所以数据集市可以被重建 | 存储随着每一次变更而增长；卫星需要按变化速率进行拆分 |
| 高度规则的结构适合代码生成 | 学习曲线陡峭；好处取决于纪律和自动化 |

核心矛盾在于适应性与直接性之间。数据保险库推迟了每一种解释，保留了每一个版本，并隔离了每一个关注点，这让数据仓库能够应对变化，并且易于审计。代价是一个没有人直接查询、并且需要它自己的工具的额外建模层。当为每一个新的数据源或规则变更而返工一个数据仓库的代价明显高于那个层的代价时，再选择它。

## 实现要点

- **生成，而不是手工编写。** 中心、链接和卫星遵循严格的模板。根据元数据驱动加载器和 DDL，使一个新的数据源只是配置，而不是代码。
- **在哈希之前规范化键。** 修剪空白、转为大写，并在复合部分之间使用一个分隔符。不一致的规范化会创建看起来正确的重复中心。
- **按数据源和变化速率拆分卫星。** 一个混合了每天都在变化的余额和很少变化的名字的卫星，会在每一次余额变化时再次存储名字。
- **使用时间点（PIT）表和桥接表。** 它们为每一个中心键预先计算“哪一个卫星行在时间 T 时是当前的”，这把保险库查询重新变成了简单的等值连接。
- **显式地处理迟到的或被纠正的数据。** 带有加载时间戳的只插入加载记录的是数据仓库何时得知了某件事。如果你还需要它在业务中何时为真，就添加一个生效时间列，并阅读[双时态数据](../双时态数据/)。
- **通过重放来测试加载器。** 把同一个暂存批次加载两次，并断言没有新的行；加载一个已变更的批次，并断言每一个变更的键有一个新的卫星行。

## 已知应用

- Dan Linstedt 在 20 世纪 90 年代开发了这种方法，并从 2000 年开始在一系列文章中发表了它；Data Vault 2.0 在 2010 年代随之而来。
- 诸如 dbt 包（例如 AutomateDV）、WhereScape 和 VaultSpeed 之类的自动化工具会生成 Data Vault 结构和加载器。
- 包括 Snowflake 和 Databricks 在内的数据仓库厂商发布了在它们的平台上实现 Data Vault 的指南，常常把原始保险库映射到一个[奖牌架构](../奖牌架构/)中的银层。

## 相关模式

- [星型模式](../星型模式/)：构建在一个保险库之上的信息集市的通常形态；为查询而优化，而不是为集成。
- [雪花模式](../雪花模式/)：为了维护而规范化维度，而数据保险库为了集成和历史而规范化整个模型。
- [缓慢变化维](../缓慢变化维/)：一个数据集市之内的维度历史；一个保险库卫星实际上是针对一切的类型 2 历史。
- [双时态数据](../双时态数据/)：给保险库的加载时间历史增加业务生效时间。
- [变更数据捕获](../变更数据捕获/)：保险库从中加载数据的暂存区的一个常见数据源。
- [抽取-加载-转换](../抽取-加载-转换/)：原始保险库适合一个 ELT 流程，业务规则在之后在数据仓库之内被应用。
- [奖牌架构](../奖牌架构/)和[数据湖仓](../数据湖仓/)：一个保险库常常被放置于其中的平台和分层。

## 参考文献与延伸阅读

- Dan Linstedt 和 Michael Olschimke，*Building a Scalable Data Warehouse with Data Vault 2.0*，Morgan Kaufmann，2015 年。
- Hans Hultgren，*Modeling the Agile Data Warehouse with Data Vault*，2012 年。
- Ralph Kimball 和 Margy Ross，*The Data Warehouse Toolkit*，第 3 版，Wiley，2013 年。<https://www.kimballgroup.com/data-warehouse-business-intelligence-resources/books/data-warehouse-dw-toolkit/>
- W. H. Inmon，*Building the Data Warehouse*，第 4 版，Wiley，2005 年。<https://www.wiley.com/en-us/Building+the+Data+Warehouse%2C+4th+Edition-p-9780764599446>
- Joe Reis 和 Matt Housley，*Fundamentals of Data Engineering*，O'Reilly，2022 年。第 8 章比较了 Inmon、Kimball 和 Data Vault。
- Data Vault Alliance，由 Dan Linstedt 创立的培训和社区组织。<https://datavaultalliance.com/>
- Wikipedia，“Data vault modeling”。<https://en.wikipedia.org/wiki/Data_vault_modeling>
