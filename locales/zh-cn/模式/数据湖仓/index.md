---
title: 数据湖仓
slug: 数据湖仓
category: data
kind: pattern
summary: 直接在廉价对象存储中的开放文件之上放置一个事务性的表层和数据仓库的功能（模式、ACID 提交、索引、治理），使数据的一个副本同时服务于 BI 和机器学习。
aliases:
  - 湖仓
  - Lakehouse
tags:
  - analytics
  - object-storage
  - table-formats
  - data-engineering
related:
  - 数据湖
  - 奖牌架构
  - 星型模式
  - lambda-架构
  - kappa-架构
  - 变更数据捕获
  - 预写日志
  - 数据网格
---
# 数据湖仓

## 概要

一个数据湖仓把数据作为开放的列式文件存储在低成本的对象存储之中，就像一个[数据湖](../数据湖/)那样，并增加了一个元数据层，它把一组组文件变成真正的表，带有 [ACID](https://en.wikipedia.org/wiki/ACID) 事务、强制执行的模式、版本控制以及用于快速查询的统计信息。BI 仪表板、SQL 分析人员、流式作业和机器学习代码都读取和写入同样的表，这消除了两层架构所维护的单独的数据仓库副本。

## 别名

湖仓（lakehouse）。这个术语由 Databricks 在 2020 年推广开来，并在 Armbrust、Ghodsi、Xin 和 Zaharia 的 CIDR 2021 论文中被正式化。

## 意图

在不放弃一个数据湖廉价、开放、可扩展的存储的情况下，获得一个数据仓库的可靠性、性能和治理，使一个组织以一种开放的格式保留它的分析数据的一个权威副本。

## 问题

一家流媒体公司运行着常见的两层架构。原始事件和数据库抽取以 Parquet 的形式落入一个对象存储数据湖之中。每天晚上，一个[抽取-转换-加载](../抽取-转换-加载/)作业把一个经过整理的子集复制到一个云数据仓库之中，以供仪表板使用。数据科学团队直接在数据湖文件上训练推荐模型。

裂缝很快就显现出来了。一个重写一个分区的 Spark 作业在中途失败了，而在六个小时里，读者看到的是新旧文件的混合。两个作业并发地追加到同一张表，而其中一个悄无声息地覆盖了另一个的输出。一个隐私请求要求删除一个用户的行，这意味着要手工重写数百个文件。数据仓库副本落后了一天，所以仪表板和模型对昨晚的观看数字产生了分歧。公司为存储和治理同样的数据付了两次费用，带着两套逐渐相互偏离的访问规则。

数据湖廉价而开放，但不可靠；数据仓库可靠，但昂贵、封闭，并且总是落后。没有人选择维护两个系统；它就是这样发生了。

## 背景与制约因素

- **对象存储之上的可靠性。** 对象存储提供单个对象的持久写入，但没有多对象的事务，所以一张由许多文件组成的表没有原子的更新。
- **一个副本与专门的副本。** 每一个额外的副本都会耗费存储、管道、陈旧性以及治理的工作。
- **开放格式。** 团队希望从 Spark、SQL 引擎、Python 以及未来的工具中查询同样的数据，而不被供应商锁定。
- **BI 性能。** 仪表板需要类似数据仓库的速度，而那需要统计信息、文件剪枝、缓存以及组织良好的文件。
- **变更。** 来自[变更数据捕获](../变更数据捕获/)的 upsert、迟到的纠正以及隐私删除都必须是一等操作。
- **流式和批处理并存。** 同一张表应当既接受流式追加，又为批处理查询提供服务。

## 解决方案

把数据保存在对象存储上的开放列式文件之中（在实践中是 [Apache Parquet](https://en.wikipedia.org/wiki/Apache_Parquet)），并用一个存储在文件旁边的事务日志或元数据树来定义每一张表。日志记录了哪些文件构成了这张表的每一个版本。一次提交首先写入新的数据文件，然后以原子的方式添加一个引用它们的新的日志条目。读者从日志中挑选一个版本，并只读取它所列出的文件，所以它们永远不会看到一次只完成了一半的写入。这是构建在文件之上的[多版本并发控制](https://en.wikipedia.org/wiki/Multiversion_concurrency_control)。

在那一层之上，湖仓增加了数据仓库的能力：模式的强制执行和演进、回溯到更早版本的时间旅行、用于数据跳过的每个文件的统计信息、压缩和聚簇、通过一个目录进行的细粒度访问控制，以及为在这些表之上运行 SQL 而优化的引擎。

参与者有：

- **对象存储**：用于数据文件和日志的廉价、持久的存储。
- **开放表格式**：[Delta Lake](https://en.wikipedia.org/wiki/Delta_Lake)、[Apache Iceberg](https://en.wikipedia.org/wiki/Apache_Iceberg) 或 Apache Hudi；定义了日志、快照和提交协议。
- **目录**：为表命名，把它们映射到它们当前的元数据，并强制执行权限（Unity Catalog、AWS Glue、Apache Polaris、Hive Metastore）。
- **引擎**：通过表格式进行读取和写入的 Spark、Trino、Flink、数据仓库引擎以及 Python 库。
- **表服务**：后台的压缩、对未被引用的文件的清理（vacuum）以及统计信息的收集。

## 结构

```mermaid
flowchart TB
    subgraph Engines
        BI[SQL and BI engine]
        SP[Spark batch jobs]
        ST[Streaming writer]
        ML[ML and Python]
    end
    CAT[[Catalog and access control]]
    subgraph Storage["Object storage"]
        LOG[(Transaction log: versions 0..n)]
        F1[(Parquet data files)]
    end
    BI --> CAT
    SP --> CAT
    ST --> CAT
    ML --> CAT
    CAT --> LOG
    LOG -->|lists files per version| F1
    TS[Table services: compaction, vacuum] --> LOG
```

每一个引擎都通过目录解析一个表名，从日志中读取最新的（或一个被请求的）版本，然后只读取那个版本所列出的数据文件。写入者添加文件，然后竞相创建下一个日志条目；每一个版本号恰好只有一个胜出者，而失败者针对新的状态进行重试。表服务通过普通的提交把小文件重写为大文件，所以读者永远不会受到干扰。

## 示例

真正的表格式很庞大，但它们的核心小到足以展示出来。下面的 TypeScript 在一个对象存储之上实现了一张最小的事务性表：一个由 JSON 提交文件组成的只追加日志，其中每一个版本都通过一次条件性的“不存在时才写入”来创建，冲突时进行乐观重试，快照读取，以及时间旅行。大多数对象存储，包括 Amazon S3、Azure Blob Storage 和 Google Cloud Storage，现在都提供了这种条件写入。

```typescript
import { randomUUID } from "node:crypto";

interface ObjectStore {
  /** Resolves false if the key already exists; the write is atomic. */
  putIfAbsent(key: string, body: string): Promise<boolean>;
  put(key: string, body: string): Promise<void>;
  get(key: string): Promise<string | undefined>;
  list(prefix: string): Promise<string[]>;
}

type Action =
  | { kind: "add"; path: string; rows: number; minDate: string; maxDate: string }
  | { kind: "remove"; path: string };

interface Commit {
  version: number;
  timestamp: string;
  operation: "append" | "overwrite" | "delete";
  actions: Action[];
}

interface Snapshot {
  version: number;
  files: Map<string, Extract<Action, { kind: "add" }>>;
}

class ConcurrentCommitError extends Error {}

class LakehouseTable {
  constructor(private readonly store: ObjectStore, private readonly root: string) {}

  private logKey(version: number): string {
    return `${this.root}/_log/${String(version).padStart(20, "0")}.json`;
  }

  async snapshot(asOfVersion?: number): Promise<Snapshot> {
    const keys = (await this.store.list(`${this.root}/_log/`)).sort();
    const files: Snapshot["files"] = new Map();
    let version = -1;
    for (const key of keys) {
      const body = await this.store.get(key);
      if (!body) continue;
      const commit = JSON.parse(body) as Commit;
      if (asOfVersion !== undefined && commit.version > asOfVersion) break;
      for (const a of commit.actions) {
        if (a.kind === "add") files.set(a.path, a);
        else files.delete(a.path);
      }
      version = commit.version;
    }
    return { version, files };
  }

  /** Data files are written first; the commit makes them visible atomically. */
  async commit(
    operation: Commit["operation"],
    build: (current: Snapshot) => Action[],
    maxAttempts = 5,
  ): Promise<number> {
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      const current = await this.snapshot();
      const next: Commit = {
        version: current.version + 1,
        timestamp: new Date().toISOString(),
        operation,
        actions: build(current),
      };
      if (await this.store.putIfAbsent(this.logKey(next.version), JSON.stringify(next))) {
        return next.version;
      }
      // Another writer took this version. Rebuild actions against the new snapshot.
    }
    throw new ConcurrentCommitError(`gave up after ${maxAttempts} attempts on ${this.root}`);
  }

  async writeDataFile(rowsAsParquet: string): Promise<string> {
    const path = `${this.root}/data/${randomUUID()}.parquet`;
    await this.store.put(path, rowsAsParquet);
    return path;
  }
}

// Usage: append a day of viewing events, then read with data skipping and time travel.
async function nightlyAppend(store: ObjectStore, encodedParquet: string) {
  const table = new LakehouseTable(store, "s3://media-lake/tables/viewing_events");
  const path = await table.writeDataFile(encodedParquet);

  const version = await table.commit("append", () => [
    { kind: "add", path, rows: 1_250_000, minDate: "2026-12-10", maxDate: "2026-12-10" },
  ]);

  const latest = await table.snapshot();
  const filesForDay = [...latest.files.values()].filter(
    (f) => f.minDate <= "2026-12-10" && f.maxDate >= "2026-12-10",
  );
  console.log(`v${version}: ${filesForDay.length} files to scan for 2026-12-10`);

  const yesterday = await table.snapshot(version - 1); // time travel
  console.log(`previous version had ${yesterday.files.size} files`);
}
```

四个湖仓的性质从这个小小的设计中自然得出。写入是原子的，因为只有当一个版本的日志条目存在时，那个版本才存在。并发的写入者被条件写入串行化，而失败者根据新鲜的状态重新构建。读者得到一致的快照，并且可以通过在日志中提前停止来进行时间旅行。每个文件的最小值和最大值统计信息让一个查询可以在不打开文件的情况下跳过它们。生产环境中的格式还增加了检查点，使读者不需要重放整个日志，增加了让不重叠的写入者都能成功的冲突检测、模式元数据，以及更多的东西。

## 何时使用

- 你运行着，或者即将构建，一个数据湖和一个数据仓库，而它们之间的复制、陈旧以及双重治理让你很痛苦。
- BI、SQL 分析、流式处理和机器学习需要同样的数据，而你希望有一个以开放格式保存、许多引擎都可以读取的副本。
- 你需要在大型分析表上进行更新、合并和删除，例如应用 CDC 流或者履行隐私删除请求。
- 可重现性很重要：你希望针对之前使用过的确切的表版本重新运行一份报告或者重新训练一个模型。
- 你希望避免把你的分析数据锁定在一个供应商的专有存储之中。

## 何时不使用

- 你的数据可以轻松地放进一个托管的数据仓库，而团队主要为仪表板编写 SQL。仅使用一个数据仓库更简单，而且许多数据仓库现在无论如何都可以读取开放表格式。
- 你需要高频率的、行级的、带有毫秒级延迟的事务性更新。那是一个运营数据库的工作负载；湖仓的提交是粗粒度的，以秒来衡量。
- 你没有能力运维表的维护（压缩、清理、统计信息）。没有它，小文件和陈旧的快照会让性能和代价持续恶化。
- 你的工作负载几乎全部是非结构化的（图像、音频），没有表格式的查询；一个带有良好编目的普通[数据湖](../数据湖/)就足够了。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 数据的一个副本服务于 BI、SQL、流式处理和机器学习 | 需要在表维护上保持纪律才能保持快速 |
| 在廉价的存储之上实现 ACID 提交、快照和时间旅行 | 提交的吞吐量是有限的；许多微小的并发写入会发生冲突 |
| 许多引擎都可以读取的开放格式 | 格式和目录的生态系统仍在趋同之中；互操作性需要测试 |
| 在大型表上进行更新、合并和删除 | 在旧的文件被清理之前，删除是逻辑上的，这对隐私期限很重要 |
| 存储和计算独立地扩展 | 对于高度并发的小查询，BI 性能可能会落后于一个经过调优的数据仓库 |

核心矛盾在于统一与专门化之间。一个湖仓押注的是，一个被变得具有事务性的单一开放存储层，可以把几乎每一个分析工作负载都服务得足够好，以至于第二个专门化的副本不值得它的代价。对于大型的、混合的工作负载，这个押注通常会得到回报。当一个工作负载占主导地位、而一个专门化的系统能把它服务得好得多时，回报就会少一些，在那里诚实的答案可能是一个湖仓外加一个小的服务存储。

## 实现要点

- **把表组织成层。** 大多数湖仓采用[奖牌架构](../奖牌架构/)：原始的铜表、经过清洗的银表，以及可供业务使用的金表，常常被建模为[星型模式](../星型模式/)。
- **与小文件作斗争。** 流式处理和频繁的追加会产生许多小文件。安排压缩，并在常见的过滤列上使用聚簇或 Z 排序。
- **小心地进行清理。** 移除不再被最近的版本所引用的文件可以回收空间并最终完成删除，同时也会终止到那些版本的时间旅行。把保留期设置为覆盖你运行时间最长的查询以及审计需要。
- **保守地选择分区。** 按高基数的列过度分区会产生微小的文件。优先使用粗粒度的分区加上文件统计信息，或者格式自己的聚簇功能。
- **选择一个目录。** 访问控制、血缘和发现属于一个每个引擎都使用的单一目录；否则你会重建你试图弥合的那个治理缺口。
- **测试并发的写入者。** 模拟两个作业向同一张表提交，并确认你的格式和设置产生的是重试，而不是丢失的更新。

## 已知应用

- Delta Lake 由 Databricks 创建，现在是一个 Linux 基金会项目，它是 Databricks 平台之下的表格式。
- Apache Iceberg 最初在 Netflix 开发，被 Snowflake、AWS（Athena、EMR、S3 Tables）、Google BigQuery、Trino、Spark 和 Flink 所支持。
- Apache Hudi 最初在 Uber 开发，专注于在数据湖表之上的增量 upsert 和变更流。
- Microsoft Fabric 以 Delta Lake 格式存储它的 OneLake 表。

## 相关模式

- [数据湖](../数据湖/)：前身；一个湖仓是一个增加了事务性表层和数据仓库功能的数据湖。
- [奖牌架构](../奖牌架构/)：在一个湖仓之内对表进行分层的通常方式。
- [星型模式](../星型模式/)：服务于 BI 的金层表的常见模型。
- [Lambda 架构](../lambda-架构/)和[Kappa 架构](../kappa-架构/)：一个湖仓所简化的流式设计，因为一张表可以既接受流式写入，又为批处理读取提供服务。
- [变更数据捕获](../变更数据捕获/)：通过合并把运营变更送入湖仓表。
- [预写日志](../预写日志/)：在数据库规模上的同一个思想；表格式的事务日志是一个由预期的文件变更组成的日志。
- [数据网格](../数据网格/)：一个常常为领域数据产品使用一个共享的湖仓平台的组织模型。

## 参考文献与延伸阅读

- Michael Armbrust、Ali Ghodsi、Reynold Xin 和 Matei Zaharia，“Lakehouse: A New Generation of Open Platforms that Unify Data Warehousing and Advanced Analytics”，Conference on Innovative Data Systems Research（CIDR），2021 年。<https://www.cidrdb.org/cidr2021/papers/cidr2021_paper17.pdf>
- Michael Armbrust 等，“Delta Lake: High-Performance ACID Table Storage over Cloud Object Stores”，Proceedings of the VLDB Endowment 13(12)，2020 年。<https://www.vldb.org/pvldb/vol13/p3411-armbrust.pdf>
- Databricks，“What is a data lakehouse?”，术语表。<https://www.databricks.com/glossary/data-lakehouse>
- Microsoft，“What is a data lakehouse?”，Azure Databricks 文档。<https://learn.microsoft.com/en-us/azure/databricks/lakehouse/>
- Apache Iceberg 文档。<https://iceberg.apache.org/>
- Delta Lake 文档。<https://delta.io/>
- Apache Hudi 文档。<https://hudi.apache.org/>
- Joe Reis 和 Matt Housley，*Fundamentals of Data Engineering*，O'Reilly，2022 年。
- Wikipedia，“Data lakehouse”。<https://en.wikipedia.org/wiki/Data_lakehouse>
