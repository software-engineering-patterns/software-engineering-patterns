---
title: 双时态数据
slug: 双时态数据
category: data
kind: pattern
summary: 为每一个事实记录两条独立的时间线，即它在现实世界中何时为真以及系统何时知道它，使你可以纠正过去，而不丢失你之前所相信的东西。
aliases:
  - 双时态历史
  - 双时态建模
  - 有效时间与事务时间
  - Bitemporal History
  - Bitemporal Modeling
  - Valid Time and Transaction Time
tags:
  - databases
  - history
  - auditing
  - finance
related:
  - 时态表
  - 缓慢变化维
  - 事件溯源
  - 审计跟踪
  - 软删除
  - 不可变对象
  - 版本化值
---
# 双时态数据

## 概要

双时态数据为每一个事实存储两个时间段。有效时间说明这个事实在业务世界中何时为真。事务时间（也被称为记录时间或系统时间）说明数据库何时持有那个信念。纠正和追溯性的变更永远不会覆盖任何东西：它们在事务时间上关闭旧的信念，并添加一个新的信念。这让你可以既回答“3 月 1 日时什么是真的？”，也回答“在 3 月 15 日，我们认为 3 月 1 日时什么是真的？”，而这正是审计人员、监管机构和薪资系统所问的问题。

## 别名

双时态历史（bitemporal history）、双时态建模（bitemporal modeling）、有效时间与事务时间（valid time and transaction time）。SQL:2011 把这两条轴称为应用时间和系统时间。

## 意图

让一个系统可以接受迟到的、追溯性的和纠正性的信息，同时保留它的知识的每一个过去的状态，使任何过去的决策都可以用做出它时可用的数据来解释。

## 问题

一个薪资系统存储每一名员工的月薪。Dana 从 1 月 1 日起的月薪是 5,000 美元。2 月 28 日，薪资发放运行，为 2 月份向 Dana 支付了 5,000 美元。3 月 20 日，Dana 的经理的批准终于到达了人力资源部（HR）：Dana 涨到 5,500 美元的加薪从 2 月 1 日起生效。HR 录入了它。

现在看看不同的人需要什么。3 月份的薪资必须支付 5,500 美元，外加 2 月份 500 美元的补发工资。为了计算那笔补发工资，系统必须既知道 Dana 2 月份的实际薪资是多少（正如我们现在所知，是 5,500 美元），也知道在支付 2 月份薪资时使用的是什么（正如我们当时所知，是 5,000 美元）。6 月份，Dana 对 2 月份的工资单提出了异议。支持人员必须完全按照它被生成时的样子，根据 2 月 28 日时的数据重现这张工资单。而在明年的一次审计中，会有人问为什么 2 月份的分类账条目后来被调整了。

使用一个单一时间线的设计，无论你走哪条路，都会丢失一些东西。如果 HR 的录入覆盖了 2 月份，2 月份的工资单就无法再被重现，而补发工资的计算也没有“之前”可以比较。如果 HR 的录入在一张[时态表](../时态表/)中的日期是 3 月 20 日，历史会显示记录在 3 月 20 日发生了变化，但薪资看起来是从 3 月份开始的，而追溯性的 2 月份就丢失了。如果录入的日期只是简单地设为 2 月 1 日并覆盖了旧的行，你知道了真相，却不知道你过去曾经相信的是别的东西。

## 背景与制约因素

- **现实世界和数据库在时间上不一致。** 变更常常被延迟记录（一份回溯日期的合同）、提前记录（一次计划在下个月进行的价格变更），或者被错误地记录然后被纠正。
- **决策必须是可重现的。** 发票、工资单、风险报告和监管申报必须只用当时可用的数据就能得到解释。
- **纠正不能摧毁证据。** 修复一个错误不应当抹去这个错误曾经存在并被据以行事的事实。
- **查询变得更难。** 每一行两个时间段，意味着每一次读取都必须在两条轴上选择一个点（或范围）。
- **写入变得更难。** 一次单一的纠正可能会把现有的行分割成好几块。
- **大多数人只用一条时间线思考。** 开发者和用户需要清晰的词汇，否则这个模型就会成为缺陷的来源。

## 解决方案

给每一行四个时间戳，构成两个半开区间：

- **有效时间** `[validFrom, validTo)`：事实在现实世界中成立的时间段。由业务用户选择。
- **事务时间** `[recordedFrom, recordedTo)`：数据库断言这一行的时间段。系统根据它自己的时钟设置它，而一个开放的结束点意味着“仍然被相信”。

除了关闭它们的事务时间之外，行永远不会被原地更新。为了针对某个有效时间范围记录一项变化，系统会：

1. 找到其有效时间与新范围相重叠的、当前被相信的行（事务时间开放）。
2. 在“现在”关闭它们的事务时间。
3. 以从现在开始的事务时间，重新插入它们的有效时间中新事实没有覆盖的部分，带着它们的旧值。
4. 以从现在开始的事务时间，为新事实的有效时间范围插入新事实。

读取会指定两个坐标。“截至有效时间 V、按照在事务时间 K 时所知”会选出其有效区间包含 V、并且其事务区间包含 K 的那一行。常见的快捷方式是“当前所知”（K = 现在）和“当时报告的样子”（K = 一份报表运行的时间）。

参与者有：

- **双时态记录**：事实加上它的两个区间。
- **写入器**：通过拆分并关闭的算法来应用变化和纠正，从不覆盖。
- **时钟**：事务时间的来源，归系统所有，从不归调用方所有。
- **查询层**：提供以有效时间和所知时间为参数的读取。

把这与它的邻居们比较一下。一个[时态表](../时态表/)只给你事务时间，由数据库维护。一个类型 2 的[缓慢变化维](../缓慢变化维/)通常只在数据仓库中给你有效时间（生效日期），并且会覆盖或追加，而不会把纠正记录为纠正。[事件溯源](../事件溯源/)自然地记录事务时间（事件的追加时间），并可以在事件载荷中把有效时间作为一个“生效日期”携带，这让它成为双时态投影的一个良好基础。

## 结构

```mermaid
flowchart TB
    subgraph K1["Known Jan 1 to Mar 20 (closed)"]
        A["Salary 5,000<br/>valid Jan 1 to forever"]
    end
    subgraph K2["Known from Mar 20 (current)"]
        B["Salary 5,000<br/>valid Jan 1 to Feb 1"]
        C["Salary 5,500<br/>valid Feb 1 to forever"]
    end
    Q1["Query: valid Feb 15, known Feb 28"] --> A
    Q2["Query: valid Feb 15, known now"] --> C
```

在 3 月 20 日之前，系统持有一个信念，即行 A。3 月 20 日，追溯性的加薪在事务时间上关闭了 A，并用两行取代了它：B 保留了 A 的有效期中加薪没有触及的部分，而 C 记录了从 2 月 1 日起的加薪。一个关于 2 月份、按 2 月 28 日时所知的查询仍然会找到 A 并返回 5,000 美元。用当前的知识提出的同一个问题会找到 C 并返回 5,500 美元。这两个答案之间的差额就是补发工资。

## 示例

这个内存存储清楚地展示了这个算法。一个生产系统会针对一张带有这四列的表把同样的逻辑放在 SQL 之中，或者使用一个原生支持双时态的数据库。有效时间使用 `YYYY-MM-DD` 字符串形式的日历日期，它们作为字符串可以被正确地比较。事务时间使用自纪元以来的毫秒数。

```typescript
type BusinessDate = string; // "YYYY-MM-DD"
const END_OF_TIME: BusinessDate = "9999-12-31";

interface BitemporalRow<T> {
  key: string;
  value: T;
  validFrom: BusinessDate;
  validTo: BusinessDate;   // exclusive
  recordedFrom: number;
  recordedTo: number;      // exclusive; Infinity while still believed
}

export class BitemporalStore<T> {
  private rows: BitemporalRow<T>[] = [];

  constructor(private readonly clock: () => number = Date.now) {}

  /** Assert that `value` holds for `key` during [validFrom, validTo). */
  assert(key: string, value: T, validFrom: BusinessDate, validTo: BusinessDate = END_OF_TIME): void {
    if (validFrom >= validTo) throw new Error("validFrom must be before validTo");
    const now = this.clock();
    const overlapping = this.rows.filter(
      (r) => r.key === key && r.recordedTo === Infinity && r.validFrom < validTo && validFrom < r.validTo,
    );

    const additions: BitemporalRow<T>[] = [];
    for (const old of overlapping) {
      old.recordedTo = now; // we no longer believe this row as a whole
      if (old.validFrom < validFrom) {
        additions.push({ ...old, validTo: validFrom, recordedFrom: now, recordedTo: Infinity });
      }
      if (validTo < old.validTo) {
        additions.push({ ...old, validFrom: validTo, recordedFrom: now, recordedTo: Infinity });
      }
    }
    additions.push({ key, value, validFrom, validTo, recordedFrom: now, recordedTo: Infinity });
    this.rows.push(...additions);
  }

  /** What was true at `validAt`, according to what we knew at `knownAt`. */
  get(key: string, validAt: BusinessDate, knownAt: number = this.clock()): T | undefined {
    return this.rows.find(
      (r) =>
        r.key === key &&
        r.validFrom <= validAt && validAt < r.validTo &&
        r.recordedFrom <= knownAt && knownAt < r.recordedTo,
    )?.value;
  }

  /** Full audit history for a key, oldest belief first. */
  history(key: string): readonly BitemporalRow<T>[] {
    return this.rows
      .filter((r) => r.key === key)
      .sort((a, b) => a.recordedFrom - b.recordedFrom || a.validFrom.localeCompare(b.validFrom));
  }
}
```

现在是薪资的场景。一个可控的时钟代替了真实时间的流逝。

```typescript
interface Salary { monthlyCents: number; currency: "USD" }

let now = Date.parse("2026-01-01T09:00:00Z");
const salaries = new BitemporalStore<Salary>(() => now);

salaries.assert("emp-1042", { monthlyCents: 500_000, currency: "USD" }, "2026-01-01");

// February payroll runs; remember exactly when.
now = Date.parse("2026-02-28T18:00:00Z");
const februaryRunAt = now;
const paidForFebruary = salaries.get("emp-1042", "2026-02-15", februaryRunAt)!; // 5,000.00

// March 20: HR records a raise effective February 1.
now = Date.parse("2026-03-20T11:30:00Z");
salaries.assert("emp-1042", { monthlyCents: 550_000, currency: "USD" }, "2026-02-01");

function backPayCents(employeeId: string, month: BusinessDate, paidAt: number): number {
  const paid = salaries.get(employeeId, month, paidAt);
  const owed = salaries.get(employeeId, month); // current knowledge
  return (owed?.monthlyCents ?? 0) - (paid?.monthlyCents ?? 0);
}

console.log(paidForFebruary.monthlyCents);                          // 500000
console.log(salaries.get("emp-1042", "2026-02-15")?.monthlyCents);  // 550000
console.log(backPayCents("emp-1042", "2026-02-15", februaryRunAt)); // 50000
console.log(salaries.get("emp-1042", "2026-01-15")?.monthlyCents);  // 500000, January untouched
```

问题陈述中的每一个问题都有一个直接的答案。2 月份的工资单可以通过把 `knownAt` 设为运行时间进行查询来重现。补发工资是两个只在 `knownAt` 上有所不同的查询之间的差额。而 `history` 向审计人员表明，系统在 3 月 20 日之前相信的是一件事，而在那之后相信的是另一件事。

## 何时使用

- 追溯性的变更是例行公事：回溯日期的合同、迟到的交易、被纠正的仪表读数、保险单批改。
- 你必须完全按照过去的输出（对账单、工资单、监管报告）被生成时的样子重现它们，即使在底层的数据被纠正之后。
- 你必须把调整，例如补发工资、保费退还或重述的数字，计算为“当时”与“现在”的知识之间的差额。
- 未来生效的变更会被提前录入，例如一个在下个月生效的价格。
- 监管机构或审计人员要求纠正作为纠正而可见，而不是无声的覆盖。

## 何时不使用

- 变更总是在被记录时生效。只有事务时间就足够了；使用一张[时态表](../时态表/)。
- 你只需要为分析设置生效日期，而纠正很少见，并且可以简单地覆盖。一个类型 2 的[缓慢变化维](../缓慢变化维/)更简单。
- 你只需要知道谁在什么时候改变了什么。一个[审计跟踪](../审计跟踪/)的构建和查询更廉价。
- 团队无法投入这种纪律：每一个查询都必须选择两个时间，而把一个默认值弄错就会产生看似合理却不正确的答案。
- 数据量很大，更新很频繁，而实际上没有人会问“截至某时所知”的问题。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 纠正和追溯性的变更永远不会摧毁信息 | 每一行上的两个区间让查询和索引变得更复杂 |
| 过去的输出可以被精确地重现 | 写入必须正确地分割并关闭行，而这很容易以微妙的方式出错 |
| 调整自然地作为两个查询的差额而得出 | 存储随着每一次纠正而增长，而不只是每一次变更 |
| 未来生效的变更是一等公民 | 开发者需要针对两种时间的培训和共享的词汇 |
| 强有力的审计能力：系统的信念本身就是历史 | 原生的数据库支持很有限；很多东西要手工构建 |

核心矛盾在于表达力与日常的简单性之间。双时态数据可以回答任何关于过去的问题，包括关于系统自己的错误的问题，但它让每一个简单的问题（“Dana 的薪资是多少？”）都带着两个隐含的参数。成功的团队把那种复杂性隐藏在一个小的、经过充分测试的查询层之后，带有合理的默认值（当前的有效时间、当前的知识），并只在需要它的地方让“截至某时所知”的参数变得显式，例如报告的重现和调整的计算。

## 实现要点

- **使用半开区间。** `[from, to)` 让相邻的时间段相接，既没有重叠也没有缺口，并让“包含”成为一对简单的比较。参见 [Allen 区间代数](https://en.wikipedia.org/wiki/Allen%27s_interval_algebra)以了解完整的区间关系集合。
- **拥有事务时钟。** 永远不要让调用方提供事务时间。使用数据库的事务时间戳，使一起被写入的所有行共享同一个时刻。
- **约束以防止重叠。** 在当前的知识之内，一个键不能有两个有效时间重叠的行。带有范围类型的 PostgreSQL 排他约束，或者 PostgreSQL 18 中添加的 `WITHOUT OVERLAPS` 主键，可以针对一条轴强制执行这一点。
- **为常见的查询建立索引。** 大多数读取使用当前的知识，所以一个针对事务结束为开放的行的部分索引可以让它们保持快速。
- **与输出一起存储所知时间。** 当你生成一张工资单或一份报告时，存储你所使用的 `knownAt` 时刻。那么之后重现它就只是一个单一的查询。
- **用场景表进行测试。** 把测试写成网格：给定在这些时间的这些断言，在（有效、所知）处查询会返回这个值。在中间分割行的纠正正是缺陷所在的地方。
- **考虑把事件溯源作为来源。** 带有一个生效日期的事件已经携带了两种时间，而双时态表可以作为投影根据它们被重建。

## 已知应用

- IBM Db2 遵循 SQL:2011，支持把一个系统时间段和一个业务时间段结合在一起的双时态表。
- XTDB 是一个围绕着双时态查询设计的数据库，每一个文档上都有有效时间和系统时间。
- Teradata Database 支持同时带有有效时间和事务时间的时态表。
- 保险单管理、薪资和交易系统通常使用双时态模型来处理批改、追溯性的薪资变更以及迟到的交易记账。

## 相关模式

- [时态表](../时态表/)：只有事务时间，由数据库维护；是一个双时态模型的一半。
- [缓慢变化维](../缓慢变化维/)：数据仓库中带有生效日期的版本化维度行，通常只有一条时间线。
- [事件溯源](../事件溯源/)：一个自然地记录事务时间、并可以在事件中携带有效时间的只追加日志。
- [审计跟踪](../审计跟踪/)：记录谁做了什么，当不需要“截至某时所知”的查询时，这是一个更轻量的答案。
- [软删除](../软删除/)：只标记删除；在一个双时态模型中，一次删除只是一个结束了一个有效时间段的事实。
- [不可变对象](../不可变对象/)：除了关闭它们的事务时间段之外，双时态的行实际上是不可变的。
- [版本化值](../版本化值/)：在分布式存储中按逻辑时间进行的版本控制，一个单轴的亲戚。

## 参考文献与延伸阅读

- Martin Fowler，“Bitemporal History”，martinfowler.com，2021 年。一篇带有示例的清晰介绍。<https://martinfowler.com/articles/bitemporal-history.html>
- Richard T. Snodgrass，*Developing Time-Oriented Database Applications in SQL*，Morgan Kaufmann，2000 年。作者提供的免费 PDF。<https://www2.cs.arizona.edu/~rts/tdbbook.pdf>
- Tom Johnston 和 Randall Weis，*Managing Time in Relational Databases: How to Design, Update and Query Temporal Data*，Morgan Kaufmann，2010 年。
- Tom Johnston，*Bitemporal Data: Theory and Practice*，Morgan Kaufmann，2014 年。
- Krishna Kulkarni 和 Jan-Eike Michels，“Temporal features in SQL:2011”，*ACM SIGMOD Record*，第 41 卷第 3 期，2012 年。<https://doi.org/10.1145/2380776.2380786>
- Martin Fowler，“Temporal Patterns”，martinfowler.com。<https://martinfowler.com/eaaDev/timeNarrative.html>
- XTDB 文档。<https://docs.xtdb.com/>
- Wikipedia，“Bitemporal modeling”。<https://en.wikipedia.org/wiki/Bitemporal_modeling>
- Wikipedia，“Valid time”。<https://en.wikipedia.org/wiki/Valid_time>
