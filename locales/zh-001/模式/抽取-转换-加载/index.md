---
title: 抽取、转换、加载
slug: 抽取-转换-加载
category: data
kind: pattern
summary: 从源系统中取出数据，在一个单独的处理步骤中清洗和重塑它，然后才把完成的结果写入目标存储。
aliases:
  - ETL
tags:
  - data-pipelines
  - data-warehousing
  - batch
  - integration
related:
  - 抽取-加载-转换
  - 星型模式
  - 缓慢变化维
  - 变更数据捕获
  - 管道与过滤器
  - 数据湖
  - 流处理
  - 消息转换器
---
# 抽取、转换、加载

## 概要

抽取、转换、加载（ETL）分三个步骤把数据从运营系统迁移到一个分析存储之中：从数据源读取它，在目标之外的一个专门的引擎中转换它（清洗、一致化、连接、聚合），并只加载完成的、已建模的结果。目标永远看不到原始的源数据。ETL 自 20 世纪 90 年代以来一直是[数据仓库](https://en.wikipedia.org/wiki/Data_warehouse)的支柱，并且当目标很昂贵、很严格，或者绝不能持有原始数据时，它仍然是正确的形态。

## 别名

ETL。当转换在加载之后于目标之内运行时，这个模式就变成了[抽取-加载-转换](../抽取-加载-转换/)（ELT），它有自己单独的页面。

## 意图

通过在任何东西被写入之前的一个受控阶段中完成所有的重塑和质量工作，向一个目标存储交付一致的、一致化的、可供分析的数据。

## 问题

一家家具零售商通过它的网上商店、四十家门店中的一个销售终端系统以及一个交易市场合作伙伴进行销售。每一个系统记录销售的方式都不同。网上商店以美分存储不含税的价格；门店以一个十进制数记录含税的欧元；交易市场每晚发送一个带有它自己的商品代码和本地时间戳的 CSV。客户以不同的标识符出现在全部三个系统之中。

财务团队想要一份单一的销售报告：按商品类目、区域和周统计的、扣除税费的、以一种货币表示的收入。一位分析人员试图通过直接查询这三个系统来构建它。查询很慢，并在门店营业时间损害了销售终端数据库。每一份报告都以略有不同的方式重新实现了税费和货币规则，所以同一周的两份报告互相矛盾。来自交易市场的商品代码与目录不匹配，所以五分之一的交易市场收入落入了“未知”之中。没有人能说出哪一份报告是对的。

组织需要一个地方，在那里“净收入”、“商品”和“区域”的规则只被应用一次，以及一个只持有分析人员可以信任的、干净的、一致化的数据的目标存储。

## 背景与制约因素

- **数据源是异构的。** 不同的模式、编码、单位、时区和标识符必须被协调一致。
- **运营系统必须受到保护。** 营业时间内繁重的分析读取会降低面向客户的系统的性能。
- **目标很严格或者代价很高。** 一个传统的数据仓库可能会对计算收费、强制执行模式，或者被许多绝不能看到处理了一半的数据的用户共享。
- **有些数据绝不能到达目标。** 个人数据可能需要被脱敏，而法规可能禁止把原始记录复制到分析系统中。
- **规则会变化。** 税务处理、类目映射和货币规则会演进，而历史可能需要被重新处理。
- **新鲜度与代价。** 频繁地运行是昂贵的；很少运行会让数据变得陈旧。

## 解决方案

把管道拆分为三个不同的阶段，在它们之间有一个暂存区。

- **抽取**以尽可能小的影响从每一个数据源读取，最好是增量地读取：只读取自上一次运行以来发生了变化的行，使用一个更新时间列、一个变更日志，或者[变更数据捕获](../变更数据捕获/)。原始的抽取结果落入一个目标的用户看不到的暂存区（文件或暂存表）之中。
- **转换**在目标之外的一个引擎中运行，例如一个专门的 ETL 服务器、一个 Spark 集群或者应用程序代码。它进行解析、验证、去重、转换单位、把代码映射到一个共享的词汇表（一致化）、为维度查找或创建代理键、处理[缓慢变化维](../缓慢变化维/)，并计算派生的值。未通过验证的行会带着一个原因进入一个拒绝区。
- **加载**把完成的记录写入目标模型，通常是一个由事实表和维度表组成的[星型模式](../星型模式/)，使用批量加载以及一次原子的替换或合并，使读者要么看到旧的数据，要么看到新的数据，永远不会看到两者的混合。

参与者有源连接器、暂存区、转换引擎、拒绝存储、目标，以及一个调度运行、跟踪高水位标记并重试失败步骤的编排器。Ralph Kimball 和 Joe Caserta 把这个流程描述为抽取、清洗、一致化和交付，这是针对转换阶段的一份有用的、更细粒度的检查清单。

## 结构

```mermaid
flowchart LR
    S1[(Web shop DB)] --> E[Extract]
    S2[(Point-of-sale DB)] --> E
    S3[Marketplace CSV] --> E
    E --> ST[(Staging area)]
    ST --> T[Transform engine: clean, conform, key lookup]
    T --> RJ[(Rejected rows)]
    T --> L[Load: bulk insert and swap]
    L --> W[(Warehouse: star schema)]
    O[Orchestrator] -.schedules and tracks watermarks.-> E
    O -.-> T
    O -.-> L
```

编排器启动每一次运行，并记住它在每一个数据源中进行到了哪里。抽取把变化了的行复制到暂存区，转换引擎产生一致化的行或拒绝的行，而加载在一个原子的步骤中把一致化的行写入数据仓库。数据仓库只持有已建模的数据；混乱留在上游。

## 示例

下面的 TypeScript 是针对销售事实表的一个每晚的 ETL 作业。抽取是按数据源增量进行的，转换是纯粹的并且可测试的，而加载写入一个暂存分区并把它替换进去。

```typescript
interface WebOrderLine { orderId: string; sku: string; qty: number; unitPriceCentsExTax: number; customerEmail: string; placedAtUtc: string; updatedAt: string }
interface StoreSale { receiptNo: string; storeId: string; productCode: string; qty: number; totalEurIncTax: string; soldAtLocal: string; storeTz: string }

interface SalesFact {
  dateKey: number;      // yyyymmdd
  productKey: number;   // surrogate key from dim_product
  regionKey: number;
  channel: "web" | "store";
  quantity: number;
  netRevenueCents: number;
  sourceRef: string;    // for lineage and deduplication
}

interface Rejected { source: string; ref: string; reason: string }

interface Dimensions {
  productKeyBySku(sku: string): number | undefined;
  productKeyByStoreCode(code: string): number | undefined;
  regionKeyForStore(storeId: string): number | undefined;
  regionKeyForWeb(): number;
  vatRateFor(productKey: number, date: Date): number;   // for example 0.21
}

const toDateKey = (d: Date): number =>
  d.getUTCFullYear() * 10_000 + (d.getUTCMonth() + 1) * 100 + d.getUTCDate();

function localToUtc(local: string, timeZone: string): Date {
  // Interpret wall-clock time in the store's zone (ignores the ambiguous hour at DST changes).
  const guess = new Date(`${local}Z`);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "2-digit",
      day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" })
      .formatToParts(guess).map((p) => [p.type, p.value]),
  );
  const wallAtGuess = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return new Date(guess.getTime() - (wallAtGuess - guess.getTime()));
}

export function transformWeb(rows: WebOrderLine[], dims: Dimensions): { facts: SalesFact[]; rejects: Rejected[] } {
  const facts: SalesFact[] = [];
  const rejects: Rejected[] = [];
  for (const r of rows) {
    const productKey = dims.productKeyBySku(r.sku);
    if (productKey === undefined) { rejects.push({ source: "web", ref: r.orderId, reason: `unknown sku ${r.sku}` }); continue; }
    if (r.qty <= 0) { rejects.push({ source: "web", ref: r.orderId, reason: "non-positive quantity" }); continue; }
    facts.push({
      dateKey: toDateKey(new Date(r.placedAtUtc)),
      productKey,
      regionKey: dims.regionKeyForWeb(),
      channel: "web",
      quantity: r.qty,
      netRevenueCents: r.qty * r.unitPriceCentsExTax,
      sourceRef: `web:${r.orderId}:${r.sku}`,
      // customerEmail is deliberately dropped: personal data never reaches the warehouse.
    });
  }
  return { facts, rejects };
}

export function transformStore(rows: StoreSale[], dims: Dimensions): { facts: SalesFact[]; rejects: Rejected[] } {
  const facts: SalesFact[] = [];
  const rejects: Rejected[] = [];
  for (const r of rows) {
    const productKey = dims.productKeyByStoreCode(r.productCode);
    const regionKey = dims.regionKeyForStore(r.storeId);
    if (productKey === undefined || regionKey === undefined) {
      rejects.push({ source: "store", ref: r.receiptNo, reason: "unmapped product or store" });
      continue;
    }
    const soldAt = localToUtc(r.soldAtLocal, r.storeTz);
    const grossCents = Math.round(Number.parseFloat(r.totalEurIncTax) * 100);
    const net = Math.round(grossCents / (1 + dims.vatRateFor(productKey, soldAt)));
    facts.push({
      dateKey: toDateKey(soldAt), productKey, regionKey, channel: "store",
      quantity: r.qty, netRevenueCents: net, sourceRef: `store:${r.storeId}:${r.receiptNo}:${r.productCode}`,
    });
  }
  return { facts, rejects };
}

interface Warehouse {
  bulkInsert(table: string, rows: SalesFact[]): Promise<void>;
  mergeInto(target: string, staging: string, keyColumn: "sourceRef"): Promise<number>;
  truncate(table: string): Promise<void>;
}
interface Sources {
  webLinesChangedSince(since: string): Promise<WebOrderLine[]>;
  storeSalesForBusinessDate(date: string): Promise<StoreSale[]>;
}
interface JobState { get(key: string): Promise<string>; set(key: string, value: string): Promise<void> }

export async function runNightlySalesEtl(src: Sources, dims: Dimensions, wh: Warehouse, state: JobState,
  saveRejects: (r: Rejected[]) => Promise<void>, businessDate: string): Promise<void> {
  // Extract: incremental web lines, one business day of store sales (read from a replica).
  const since = await state.get("web.highWaterMark");
  const [webRows, storeRows] = await Promise.all([src.webLinesChangedSince(since), src.storeSalesForBusinessDate(businessDate)]);

  // Transform: outside the warehouse, pure functions.
  const web = transformWeb(webRows, dims);
  const store = transformStore(storeRows, dims);

  // Load: stage, then merge atomically on sourceRef so reruns are safe.
  await wh.truncate("stg_fact_sales");
  await wh.bulkInsert("stg_fact_sales", [...web.facts, ...store.facts]);
  const merged = await wh.mergeInto("fact_sales", "stg_fact_sales", "sourceRef");
  await saveRejects([...web.rejects, ...store.rejects]);

  const newMark = webRows.reduce((max, r) => (r.updatedAt > max ? r.updatedAt : max), since);
  await state.set("web.highWaterMark", newMark); // only after a successful load
  console.info(`fact_sales: merged ${merged}, rejected ${web.rejects.length + store.rejects.length}`);
}
```

转换函数接受普通的数组并返回普通的数组，所以单元测试不需要数据库。以 `sourceRef` 为键的合并让作业在一次失败之后可以安全地重新运行，而高水位标记只在加载成功之后才会移动。个人数据（`customerEmail`）在转换阶段被移除，所以它根本不会到达数据仓库；而使用 ELT 时，它会首先落入那里。

## 何时使用

- 目标是一个计算昂贵、模式严格，或者许多用户必须永远只能看到完成的数据的数据仓库或数据库。
- 个人数据或受监管的数据必须在它到达分析存储之前被脱敏、令牌化或丢弃。
- 数据源需要繁重的清洗、解析或协调，而这在 SQL 中很笨拙，例如固定宽度的文件、大型机抽取结果或者杂乱的 CSV。
- 你正在加载到一个本身无法转换数据的目标之中，例如一个搜索索引、一个报表数据库或者一个 SaaS 应用程序。
- 批处理的新鲜度（每小时或每天）就足够了，而你重视每一个周期一次可预测的、可审计的运行。

## 何时不使用

- 你的目标是一个带有廉价的、弹性的计算的现代云数据仓库或湖仓，而分析人员希望用 SQL 迭代转换。[抽取-加载-转换](../抽取-加载-转换/)通常更灵活。
- 你需要在事件发生之后几秒钟之内就得到结果；使用[流处理](../流处理/)。
- 你希望保留原始的历史以便在之后重新派生模型，并且没有避免存储它的合规理由；把原始数据落入一个[数据湖](../数据湖/)，或者使用 ELT。
- “转换”是一次直接的复制。一个复制工具或者变更数据捕获比一个 ETL 作业更简单。
- 一个单一的应用程序同时拥有数据源和消费者；一个[物化视图](../物化视图/)或一个读模型可能就足够了。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 目标只持有干净的、一致化的、已建模的数据 | 原始数据没有被保留在目标之中，所以新的问题可能需要一次新的抽取 |
| 敏感数据可以在被存储之前被移除 | 需要构建、运行和扩展一个单独的转换引擎 |
| 繁重的处理不会消耗目标的计算资源 | 逻辑常常存在于分析人员难以修改的工具或代码之中 |
| 拒绝和数据质量检查在一个受控的地方进行 | 批处理窗口会增加延迟，而长时间的作业可能会超出窗口 |
| 成熟的工具、实践以及维度建模指南 | 在规则变更之后重新处理历史需要从数据源重新抽取 |

核心矛盾在于控制与灵活性之间。ETL 预先决定了目标将会包含什么，并保证它的质量，而这正是你对于一份受治理的财务报告所想要的，也正是当一位分析人员提出一个没有人建模过的问题时拖慢你的东西。如果你的目标可以廉价地存储原始数据并自己运行转换，那么大部分的控制就可以在不损失质量的情况下转移到目标之中，而那就是 ELT 的权衡。

## 实现要点

- **增量地抽取。** 完整的抽取每个月都会变得更慢。使用带有一个安全重叠的更新时间列，或者在数据源支持时使用变更数据捕获。
- **从副本读取。** 让抽取指向只读副本或备份，永远不要在高峰时段指向主库。
- **让加载是幂等的。** 按一个自然键或源键进行合并，或者替换整个分区，使重新运行不会重复行（参见[幂等接收者](../幂等接收者/)）。
- **让转换保持纯粹。** 把 I/O 与逻辑分离开来，使税费、货币和映射的规则可以用测试夹具进行单元测试。
- **永远不要悄无声息地丢弃坏的行。** 把它们带着一个原因路由到一张拒绝表，并在拒绝率跳升时发出告警。
- **最后推进水位标记。** 只在一次成功的加载之后才移动高水位标记，否则一次失败的运行就会丢失数据。
- **以阶段的方式思考。** ETL 是一个[管道与过滤器](../管道与过滤器/)管道：小的、可组合的步骤比一个巨大的脚本更容易重新运行和推理。

## 已知应用

- 诸如 Informatica PowerCenter、IBM DataStage、Microsoft SQL Server Integration Services（SSIS）和 Talend 之类的企业 ETL 工具。
- Azure Data Factory 和 AWS Glue 提供带有基于代码的或可视化的转换步骤的托管 ETL。
- Apache Spark 作业被广泛地用作向数据仓库进行大规模 ETL 的转换引擎。
- Kimball 风格的维度数据仓库自 20 世纪 90 年代以来一直使用 ETL 来填充星型模式。

## 相关模式

- [抽取-加载-转换](../抽取-加载-转换/)：重新排序的变体，它首先加载原始数据，然后在目标之内进行转换。
- [星型模式](../星型模式/)：ETL 加载最常见的目标模型。
- [缓慢变化维](../缓慢变化维/)：转换步骤为了保留维度历史而应用的一种技术。
- [变更数据捕获](../变更数据捕获/)：一种高效的、低影响的抽取方法。
- [管道与过滤器](../管道与过滤器/)：一个 ETL 管道所遵循的一般架构风格。
- [消息转换器](../消息转换器/)：ETL 的逐记录转换在集成模式中的表亲。
- [流处理](../流处理/)：当批处理延迟太高时的持续性替代方案。
- [数据湖](../数据湖/)：一个常常位于 ETL 之前或旁边的原始落地区。

## 参考文献与延伸阅读

- Ralph Kimball 和 Joe Caserta，*The Data Warehouse ETL Toolkit: Practical Techniques for Extracting, Cleaning, Conforming, and Delivering Data*，Wiley，2004 年。<https://www.wiley.com/en-us/The+Data+Warehouse+ETL+Toolkit%3A+Practical+Techniques+for+Extracting%2C+Cleaning%2C+Conforming%2C+and+Delivering+Data-p-9780764567575>
- Ralph Kimball 和 Margy Ross，*The Data Warehouse Toolkit: The Definitive Guide to Dimensional Modeling*，第 3 版，Wiley，2013 年。<https://www.wiley.com/en-us/The+Data+Warehouse+Toolkit%3A+The+Definitive+Guide+to+Dimensional+Modeling%2C+3rd+Edition-p-9781118530801>
- Kimball Group，关于 ETL 和维度建模的文章与设计技巧。<https://www.kimballgroup.com/>
- Microsoft，“Extract, transform, load (ETL)”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/data-guide/relational-data/etl>
- Joe Reis 和 Matt Housley，*Fundamentals of Data Engineering*，O'Reilly Media，2022 年。<https://www.oreilly.com/library/view/fundamentals-of-data-engineering/9781098108298/>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年，第 3 章关于数据仓库，第 10 章关于批处理。<https://dataintensive.net/>
- Wikipedia，“Extract, transform, load”。<https://en.wikipedia.org/wiki/Extract,_transform,_load>
