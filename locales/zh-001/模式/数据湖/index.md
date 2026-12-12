---
title: 数据湖
slug: 数据湖
category: data
kind: pattern
summary: 把来自许多数据源的原始数据以其原始格式落入廉价的、可扩展的存储之中，并只在有人读取它时才施加结构。
aliases:
  - 读时模式存储
  - 企业数据湖
  - Schema-on-read store
  - Enterprise data lake
tags:
  - analytics
  - big-data
  - object-storage
  - data-engineering
related:
  - 数据湖仓
  - 奖牌架构
  - 抽取-加载-转换
  - 抽取-转换-加载
  - 星型模式
  - 数据网格
  - lambda-架构
  - 变更数据捕获
---
# 数据湖

## 概要

一个数据湖是一个中心化的存储库，它把来自许多数据源的原始数据，无论是否结构化，以其原生的格式存储在廉价的、可扩展的存储之上，例如一个分布式文件系统或[对象存储](https://en.wikipedia.org/wiki/Object_storage)。数据先被写入，之后再被解释：每一个消费者在读取时施加它自己的模式（“读时模式”）。数据湖用一个数据仓库的前期建模换取灵活性和低廉的摄取代价，并且它需要有意的编目和治理才能保持有用。

## 别名

读时模式存储（schema-on-read store）；企业数据湖（enterprise data lake）。一个失去了它的目录和所有权的数据湖常常被称为一个[数据沼泽](https://en.wikipedia.org/wiki/Data_swamp)。

## 意图

廉价而完整地捕获所有可能有用的数据，而无需首先决定它将会回答的每一个问题，使分析人员、数据科学家和下游的管道可以在之后探索、重新处理和建模它。

## 问题

一家网约车公司运行着一个经典的[数据仓库](https://en.wikipedia.org/wiki/Data_warehouse)。每一个新的数据集都要经过一次申请：一名工程师设计表，编写一个[抽取-转换-加载](../抽取-转换-加载/)作业，并丢弃任何目标模式中没有位置容纳的东西。来自司机应用的 GPS 定位（每天数十亿条）、原始的点击流 JSON、客服聊天记录以及支付提供商的每日 CSV 文件，要么被作为“不是报表数据”而拒绝，要么被挤进会丢失细节的列中。

然后数据科学团队希望用去年逐秒的 GPS 轨迹训练一个定价模型。这些轨迹在加载之前被聚合成了每次行程一行，而原始的定位数据被删除了。这个问题无法被回答，而无论多少 SQL 都无法把细节找回来。

数据仓库保存那样的数据量的代价也太高了。它的存储和计算是耦合在一起的，并且是按照在已建模数据上进行交互式查询来定价的，而不是为了保留可能每个季度才被读取一次的 PB 级半结构化文件。

## 背景与制约因素

- **未知的未来问题。** 有用的分析常常是在数据被收集之后才被发现的。在加载时丢弃细节会永久地关上一些门。
- **多样性。** JSON 事件、CSV 导出、图像、日志和数据库变更流无法放进一个关系型模式之中。
- **数据量和代价。** 在一个数据仓库中保留多年的原始历史是昂贵的；对象存储每 TB 的价格要便宜一个数量级。
- **摄取速度。** 团队希望今天就开始收集一个新的数据源，而不是在一个建模项目之后。
- **可发现性和可信度。** 没有目录、所有者或文档的原始文件会迅速变得不可用并且不安全。
- **安全和隐私。** 一切的一个中心化副本会集中敏感数据，并且必须相应地被治理。

## 解决方案

把存储数据与为数据建模分离开来。把每一个数据源原样摄取到持久的、廉价的存储之中，按数据源和到达时间进行组织，并在一个目录中记录落入了什么。让每一个消费者使用可以直接查询文件的引擎，以它所需要的模式读取原始文件。在数据湖的下游构建经过整理的、已建模的数据集（包括数据仓库表），使它们总是可以根据原始副本被重建。

参与者有：

- **存储层**：对象存储（Amazon S3、Azure Data Lake Storage、Google Cloud Storage）或者一个分布式文件系统，例如来自 [Apache Hadoop](https://en.wikipedia.org/wiki/Apache_Hadoop) 的 HDFS。廉价、持久、实际上无限，并与计算解耦。
- **摄取**：批量文件投递、流式接收器以及[变更数据捕获](../变更数据捕获/)数据源，它们不加修改地落入数据，通常带着一种[抽取-加载-转换](../抽取-加载-转换/)的思维方式。
- **区域**：用于原始数据（不可变的落地区）、经过清洗或标准化的数据以及经过整理的数据的单独区域。命名各不相同；[奖牌架构](../奖牌架构/)是一种流行的约定。
- **目录和元数据**：一个包含数据集、模式、所有者、分区和血缘的注册中心（Hive Metastore、AWS Glue Data Catalog、Unity Catalog）。没有它，数据湖就是一堆文件。
- **处理和查询引擎**：[Apache Spark](https://en.wikipedia.org/wiki/Apache_Spark)、Trino、Presto、Hive 以及在原地读取文件的无服务器查询服务。
- **治理**：访问控制、加密、保留规则和数据分类。

## 结构

```mermaid
flowchart LR
    subgraph Sources
        A[App events]
        B[Database CDC]
        C[Partner CSV files]
        D[Logs and images]
    end
    subgraph Lake["Object storage"]
        R[(raw zone)]
        S[(standardized zone)]
        K[(curated zone)]
    end
    CAT[[Catalog and lineage]]
    A --> R
    B --> R
    C --> R
    D --> R
    R --> S --> K
    R -.registers.-> CAT
    S -.registers.-> CAT
    K -.registers.-> CAT
    K --> WH[Warehouse and BI]
    S --> DS[Data science notebooks]
    R --> RE[Reprocessing jobs]
```

一切都原封不动地通过原始区进入，并且永远不会在那里被编辑。作业读取原始数据，修正类型和格式，并写入标准化区，通常是以一种诸如 [Apache Parquet](https://en.wikipedia.org/wiki/Apache_Parquet) 之类的列式格式。经过整理的数据集服务于特定的用途。每一次写入都会在目录中注册。因为原始区被保留了下来，所以当逻辑变化时，任何下游的数据集都可以被重建。

## 示例

下面的 TypeScript 是一个数据湖的应用程序一侧：一个落地器，它把原始的事件批次以一个可预测的、分区的路径写入对象存储，并在一个目录中注册它们；以及一个读时模式的消费者，它在读取时应用它自己的解析规则。`ObjectStore` 和 `Catalog` 接口代表一个与 S3 兼容的客户端和一个元数据存储。

```typescript
import { createHash, randomUUID } from "node:crypto";

interface ObjectStore {
  put(key: string, body: Uint8Array, metadata: Record<string, string>): Promise<void>;
  get(key: string): Promise<Uint8Array>;
  list(prefix: string): Promise<string[]>;
}

interface DatasetRegistration {
  dataset: string;
  zone: "raw" | "standardized" | "curated";
  path: string;
  format: "jsonl" | "csv" | "parquet";
  owner: string;
  containsPersonalData: boolean;
  sourceSystem: string;
  recordCount: number;
  checksum: string;
  ingestedAt: string;
}

interface Catalog {
  register(entry: DatasetRegistration): Promise<void>;
}

class RawLander {
  private readonly encoder = new TextEncoder();

  constructor(
    private readonly store: ObjectStore,
    private readonly catalog: Catalog,
    private readonly owner: string,
  ) {}

  // Writes records exactly as received; no parsing, no dropped fields.
  async land(source: string, dataset: string, records: readonly unknown[], personal: boolean) {
    const now = new Date();
    const day = now.toISOString().slice(0, 10);
    const key = `raw/${source}/${dataset}/ingest_date=${day}/${now.getTime()}-${randomUUID()}.jsonl`;
    const body = this.encoder.encode(records.map((r) => JSON.stringify(r)).join("\n"));
    const checksum = createHash("sha256").update(body).digest("hex");

    await this.store.put(key, body, { source, dataset, checksum });
    await this.catalog.register({
      dataset: `${source}.${dataset}`,
      zone: "raw",
      path: key,
      format: "jsonl",
      owner: this.owner,
      containsPersonalData: personal,
      sourceSystem: source,
      recordCount: records.length,
      checksum,
      ingestedAt: now.toISOString(),
    });
    return key;
  }
}

// One consumer's view of the raw GPS data. Another team may read the same files differently.
interface GpsPing {
  driverId: string;
  at: Date;
  lat: number;
  lon: number;
}

function parsePing(line: string): GpsPing | undefined {
  const raw: unknown = JSON.parse(line);
  if (typeof raw !== "object" || raw === null) return undefined;
  const r = raw as Record<string, unknown>;
  // Old app versions sent "ts" in seconds; newer ones send "timestamp" in ISO format.
  const at =
    typeof r.timestamp === "string" ? new Date(r.timestamp)
    : typeof r.ts === "number" ? new Date(r.ts * 1000)
    : undefined;
  const lat = Number(r.lat);
  const lon = Number(r.lon ?? r.lng);
  if (!at || typeof r.driver_id !== "string" || !Number.isFinite(lat) || !Number.isFinite(lon)) {
    return undefined;
  }
  return { driverId: r.driver_id, at, lat, lon };
}

async function readPings(store: ObjectStore, day: string): Promise<GpsPing[]> {
  const decoder = new TextDecoder();
  const keys = await store.list(`raw/driver-app/gps/ingest_date=${day}/`);
  const pings: GpsPing[] = [];
  for (const key of keys) {
    const text = decoder.decode(await store.get(key));
    for (const line of text.split("\n")) {
      if (!line) continue;
      const ping = parsePing(line);
      if (ping) pings.push(ping);
    }
  }
  return pings;
}

// Usage
async function demo(store: ObjectStore, catalog: Catalog, incoming: unknown[]) {
  const lander = new RawLander(store, catalog, "mobility-data-team");
  await lander.land("driver-app", "gps", incoming, true);

  const pings = await readPings(store, new Date().toISOString().slice(0, 10));
  console.log(`parsed ${pings.length} pings`);
}
```

落地器不对含义做出任何决定，而这正是重点所在：原始文件持有应用发送的任何东西，包括还没有人使用的字段。消费者携带着模式，包括关于两种历史载荷格式的知识。这种灵活性也是风险所在：如果五个团队各自编写它们自己的 `parsePing`，它们就会产生分歧。一旦有不止一个消费者需要共享的解析，就把它提升为一个标准化区的数据集。

## 何时使用

- 你需要以低廉的代价保留大量的、半结构化的或非结构化的数据（事件、日志、传感器读数、文档、图像）。
- 数据未来的用途是未知的，而保留原始的细节保留了回答新问题的选项。
- 数据科学和机器学习团队需要原始的、细粒度的数据，而一个已建模的数据仓库会把它们聚合掉。
- 你希望有一个可重放的原始副本，使下游的模型，包括数据仓库表，可以在逻辑变化时被重建。
- 许多数据源必须被快速接入，而建模可以在之后进行。

## 何时不使用

- 你的数据主要是关系型的、规模适中的，并且用于充分理解的报表。一个带有[星型模式](../星型模式/)的数据仓库能更好地服务于此，并且运维工作更少。
- 你无法为编目、所有权和访问控制配备人员。一个未被治理的数据湖会变成一片沼泽，而如果它持有个人数据，还会成为一个合规风险。
- 用户需要对同样的表进行事务性的更新、删除以及一致的并发读取。一个普通的文件数据湖缺少 [ACID](https://en.wikipedia.org/wiki/ACID) 保证；考虑一个[数据湖仓](../数据湖仓/)。
- 消费者需要低延迟的点查找，或者带有亚秒级响应的交互式仪表板。原始文件并没有为此建立索引。
- “为了以防万一而存储一切”与隐私法律对相关数据规定的数据最小化义务相冲突。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 对于大量的数据和长期的保留来说，存储非常廉价 | 没有目录和所有者，数据会变得无法被找到、不被信任 |
| 接受任何格式；接入一个数据源很快 | 每一个消费者都必须理解原始格式；模式逻辑会被重复 |
| 原始的历史允许完整的重新处理 | 普通文件上没有内置的事务、更新或删除 |
| 存储和计算独立地扩展 | 查询性能取决于文件布局、格式以及分区的纪律 |
| 直接服务于数据科学和机器学习 | 集中了敏感数据；文件级别的访问控制很粗糙 |

核心矛盾在于推迟决策与让数据变得可用之间。读时模式在写入时是解放性的，而在读取时是昂贵的：每一个问题都要重新支付解释原始数据的代价，而每一个团队都可以以不同的方式解释它。成功的数据湖把原始区保留为一个不可变的归档，并迅速推进到少数几个标准化的、有文档记录的、有所有者的数据集，而大多数人改为读取这些数据集。

## 实现要点

- **让原始区是只追加的。** 永远不要编辑已落地的文件。纠正以新文件的形式落地；由下游的作业决定哪个版本胜出。
- **为剪枝设计路径。** 按日期和数据源进行分区（`ingest_date=2026-12-11`），使引擎可以跳过不相关的文件。避免数百万个小文件；在后续的区域中压缩它们。
- **尽早转换为列式格式。** 与 JSON 或 CSV 相比，标准化区中的 Parquet 或 ORC 会大幅削减存储和扫描的代价。
- **注册一切。** 绕过目录的写入会产生孤立的数据。让注册成为落地代码的一部分，就像示例中那样，并记录[数据血缘](https://en.wikipedia.org/wiki/Data_lineage)。
- **在落地时对敏感数据进行分类。** 在到达时标记个人数据，加密它，并规划你将如何在不可变的存储中履行删除请求（例如通过把个人字段保存在单独的、可删除的文件中，或者通过加密粉碎）。
- **为每一个区域设置保留期。** 原始数据可以在一个归档存储层中保留多年；中间区域可以更短。

## 已知应用

- James Dixon，当时 Pentaho 的首席技术官，在 2010 年的一篇博客文章中创造了“数据湖”这个术语，把它与“数据集市”进行对比，他把后者比作瓶装水。
- 带有 HDFS 和 Hive 的 Hadoop 集群是企业数据湖的第一波浪潮；它们中的大多数后来都迁移到了云对象存储。
- 带有 AWS Lake Formation 和 Glue 的 Amazon S3、Azure Data Lake Storage Gen2，以及带有 BigLake 的 Google Cloud Storage，是常见的云构建块。

## 相关模式

- [数据湖仓](../数据湖仓/)：在数据湖存储之上增加事务性的表格式和数据仓库的功能，修复了数据湖最薄弱的地方。
- [奖牌架构](../奖牌架构/)：针对一个数据湖或湖仓之内的区域的一种命名和分层约定。
- [抽取-加载-转换](../抽取-加载-转换/)：一个数据湖所隐含的加载风格，其中原始数据先落地，之后再被转换。
- [抽取-转换-加载](../抽取-转换-加载/)：在存储之前塑造数据的数据仓库风格的替代方案。
- [星型模式](../星型模式/)：根据数据湖构建的、经过整理的、可供查询的数据集的一种常见形态。
- [数据网格](../数据网格/)：针对中心化的数据湖团队成为瓶颈的一个组织层面的答案，按领域分配所有权。
- [Lambda 架构](../lambda-架构/)：常常把数据湖用作它的批处理层的不可变主数据集。
- [变更数据捕获](../变更数据捕获/)：把运营数据库的变更送入原始区的一种标准方式。

## 参考文献与延伸阅读

- James Dixon，“Pentaho, Hadoop, and Data Lakes”，2010 年。<https://jamesdixon.wordpress.com/2010/10/14/pentaho-hadoop-and-data-lakes/>
- Martin Fowler，“DataLake”，martinfowler.com，2015 年。<https://martinfowler.com/bliki/DataLake.html>
- Microsoft，“What is a data lake?”，Azure 架构中心。<https://learn.microsoft.com/en-us/azure/architecture/data-guide/scenarios/data-lake>
- Amazon Web Services，“What is a data lake?”。<https://aws.amazon.com/what-is/data-lake/>
- Joe Reis 和 Matt Housley，*Fundamentals of Data Engineering*，O'Reilly，2022 年。
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。第 10 章讨论了把原始数据存储在分布式文件系统中并在之后解释它。<https://dataintensive.net/>
- Michael Armbrust、Ali Ghodsi、Reynold Xin 和 Matei Zaharia，“Lakehouse: A New Generation of Open Platforms that Unify Data Warehousing and Advanced Analytics”，CIDR 2021。描述了数据湖与数据仓库两层架构的问题。<https://www.cidrdb.org/cidr2021/papers/cidr2021_paper17.pdf>
- Wikipedia，“Data lake”。<https://en.wikipedia.org/wiki/Data_lake>
