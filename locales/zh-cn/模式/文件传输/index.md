---
title: 文件传输
slug: 文件传输
category: enterprise-integration
kind: pattern
summary: 通过让一个应用程序以约定好的格式在约定好的位置写入文件，而另一个应用程序按照它自己的日程读取并处理这些文件，来集成应用程序。
aliases:
  - 基于文件的集成
  - 批量文件交换
  - File-Based Integration
  - Batch File Exchange
tags:
  - integration-styles
  - batch
  - eip
  - data-exchange
related:
  - 共享数据库
  - 远程过程调用
  - 消息传递
  - 存单
  - 幂等接收者
  - 规范数据模型
  - 轮询消费者
  - 消息转换器
---
# 文件传输

## 概要

文件传输通过文件把两个应用程序连接起来。生产者把它的数据写入一个双方约定好格式的文件，把它放在一个共享的位置，然后回去做它自己的工作；消费者稍后取走这个文件并导入它。它是 *Enterprise Integration Patterns* 中四种集成风格里最古老、最通用的一种，而它成为正确答案的次数比它的名声所暗示的要多。

## 别名

基于文件的集成、批量文件交换、“文件投放”或者“平面文件接口”。在企业对企业的工作中，当文件格式是诸如 ANSI X12 或 UN/EDIFACT 之类的标准时，同样的思想以[电子数据交换](https://en.wikipedia.org/wiki/Electronic_data_interchange)（EDI）的名义流传。

## 意图

让构建在不同平台上、用不同语言、由不同团队或公司开发的应用程序可以共享数据，而它们除了一个文件格式、一个位置和一个日程之外，对彼此一无所知。

## 问题

你的电子商务平台整天都在接收订单。一个第三方仓库，由另一家公司在一个你永远也看不到的系统上运营，负责发货。仓库的软件已有十年历史，每晚运行一次导入，而它的供应商只提供一种集成选项：“在凌晨 2 点之前把一个 CSV 放进我们的 SFTP 文件夹，我们第二天早上就会发货。”

你可以争取一个 API。供应商今年不会构建它。你可以请求访问他们的数据库。他们会一笑置之。双方用他们已经拥有的工具*能*做的事情，就是读写文件。每一个操作系统、每一种语言以及每一个套装应用程序都知道如何做到这一点。

这个集成仍然必须可靠地工作。仓库绝不能因为你的导出仍在写入而只导入半个文件。它绝不能因为一个文件被取走了两次而把同一个订单发货两次。而当一个订单丢失时，必须有人能够说出它在哪个文件中，那个文件是否到达了，以及它是否完整。

## 背景与制约因素

- **异构性。** 这些应用程序不共享任何运行时、语言或供应商。文件是最小公分母。
- **独立性。** 每一方都希望自由地修改自己的内部。一个文件格式是一份狭窄的、显式的契约，它隐藏了其他的一切。
- **不同的节奏。** 生产者实时工作；消费者可能每晚运行一次。任何一方都不应当等待另一方。
- **组织边界。** 跨越公司时，一个通过 [SFTP](https://en.wikipedia.org/wiki/SSH_File_Transfer_Protocol) 进行的文件投放，常常是安全和法务团队唯一会迅速批准的渠道。
- **数据量。** 移动一百万行数据，作为一个压缩文件是廉价的，而作为一百万次网络调用则是昂贵的。
- **新鲜度。** 每天移动一次的数据在到达时最多已经过时一天。有些业务流程能容忍这一点；许多则不能。
- **运维上的脆弱性。** 文件可能是部分的、重复的、命名错误的、迟到的，或者被悄悄地跳过。没有任何管道会告诉你这些；你必须自己构建这些检查。

## 解决方案

就一个文件格式、一个命名约定、一个位置和一个日程达成一致。生产者把它的数据导出到一个文件并发布到那个位置；消费者发现新的文件，校验它们，导入它们，并记录它已经这样做了。每一个应用程序都在它自己的内部模型与共享的文件格式之间进行转换，所以任何一方都不需要了解另一方的内部。

参与者有：

- **生产者（导出者）**：从它自己的存储中提取数据，并以约定的格式写出。
- **文件格式**：契约。[逗号分隔值](https://en.wikipedia.org/wiki/Comma-separated_values)（CSV）、定宽记录、XML、JSON Lines、Parquet，或者一个行业标准。它的规范就是这个集成的 API。
- **共享位置**：一个网络共享上的目录、一台 SFTP 服务器，或者一个对象存储桶。
- **清单或尾记录**：告诉消费者文件是完整无损的元数据：记录数、[校验和](https://en.wikipedia.org/wiki/Checksum)、批次标识符以及创建时间。
- **消费者（导入者）**：发现文件，校验它们，把它们转换为它自己的模型，并追踪它已经处理过哪些文件。

决定文件传输成败的，并不是格式。而是*完整性*（消费者如何知道文件已经完成了？）、*身份*（它如何知道它以前见过这个文件？）以及*所有权*（谁来删除或归档文件，以及何时？）。

## 结构

```mermaid
sequenceDiagram
    participant P as Producer (order service)
    participant S as Shared location (SFTP or bucket)
    participant C as Consumer (warehouse import)
    P->>P: Export orders to temp file
    P->>S: Upload orders-2026-12-10.csv.part
    P->>S: Rename to orders-2026-12-10.csv
    P->>S: Write orders-2026-12-10.manifest.json
    Note over C: Nightly schedule fires
    C->>S: List *.manifest.json
    C->>S: Read data file, verify count and checksum
    C->>C: Import rows idempotently
    C->>S: Move files to archive/
```

生产者写入一个临时名称，只在文件完整时才重命名，因为在同一个文件系统内的一次重命名是[原子的](https://en.wikipedia.org/wiki/Atomicity_(database_systems))，而一次漫长的写入则不是。它最后写入清单，所以清单的存在就意味着“数据文件已就绪”。消费者只寻找清单，对照清单检查数据文件，导入，然后归档。一个未能通过校验的文件会被送到一个隔离文件夹供人检查，而不是被导入或被悄悄地丢弃。

## 示例

下面的导出者把一天的订单写成 CSV，然后发布一个包含行数和一个 SHA-256 校验和的清单。导入者只处理那些有清单的文件，验证它们，跳过它已经导入过的批次，并归档它处理过的东西。

```typescript
import { createHash } from "node:crypto";
import { mkdir, readFile, readdir, rename, writeFile } from "node:fs/promises";
import path from "node:path";

interface OrderLine {
  orderId: string;
  sku: string;
  quantity: number;
  shipToPostalCode: string;
}

interface Manifest {
  batchId: string;
  dataFile: string;
  recordCount: number;
  sha256: string;
  createdAt: string;
  formatVersion: 2;
}

const HEADER = ["order_id", "sku", "quantity", "ship_to_postal_code"];

function csvField(value: string | number): string {
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

function sha256(content: string): string {
  return createHash("sha256").update(content, "utf8").digest("hex");
}

export async function exportOrders(outboxDir: string, businessDate: string, lines: OrderLine[]): Promise<Manifest> {
  const batchId = `orders-${businessDate}`;
  const dataFile = `${batchId}.csv`;
  const rows = lines.map((l) => [l.orderId, l.sku, l.quantity, l.shipToPostalCode].map(csvField).join(","));
  const content = [HEADER.join(","), ...rows].join("\r\n") + "\r\n";

  // Write under a temporary name, then rename: readers never see a half-written file.
  const tmp = path.join(outboxDir, `${dataFile}.part`);
  await writeFile(tmp, content, "utf8");
  await rename(tmp, path.join(outboxDir, dataFile));

  const manifest: Manifest = {
    batchId,
    dataFile,
    recordCount: lines.length,
    sha256: sha256(content),
    createdAt: new Date().toISOString(),
    formatVersion: 2,
  };
  // The manifest goes last: its presence is the "ready" signal.
  const manifestTmp = path.join(outboxDir, `${batchId}.manifest.json.part`);
  await writeFile(manifestTmp, JSON.stringify(manifest, null, 2), "utf8");
  await rename(manifestTmp, path.join(outboxDir, `${batchId}.manifest.json`));
  return manifest;
}

export interface ImportLedger {
  hasImported(batchId: string): Promise<boolean>;
  recordImport(batchId: string, lines: OrderLine[]): Promise<void>; // one transaction
}

function parseCsv(content: string): OrderLine[] {
  const [header, ...rows] = content.trimEnd().split("\r\n");
  if (header !== HEADER.join(",")) throw new Error(`unexpected header: ${header}`);
  // This format never quotes fields that the warehouse reads; a full CSV parser handles the general case.
  return rows.map((row, i) => {
    const [orderId, sku, quantity, shipToPostalCode] = row.split(",");
    const qty = Number(quantity);
    if (!orderId || !sku || !shipToPostalCode || !Number.isInteger(qty) || qty <= 0) {
      throw new Error(`invalid row ${i + 2}: ${row}`);
    }
    return { orderId, sku, quantity: qty, shipToPostalCode };
  });
}

export async function importPendingBatches(inboxDir: string, ledger: ImportLedger): Promise<string[]> {
  const archiveDir = path.join(inboxDir, "archive");
  const quarantineDir = path.join(inboxDir, "quarantine");
  await Promise.all([mkdir(archiveDir, { recursive: true }), mkdir(quarantineDir, { recursive: true })]);

  const imported: string[] = [];
  const manifests = (await readdir(inboxDir)).filter((f) => f.endsWith(".manifest.json")).sort();

  for (const manifestName of manifests) {
    const manifest = JSON.parse(await readFile(path.join(inboxDir, manifestName), "utf8")) as Manifest;
    const dataPath = path.join(inboxDir, manifest.dataFile);
    const move = async (dir: string) => {
      await rename(dataPath, path.join(dir, manifest.dataFile));
      await rename(path.join(inboxDir, manifestName), path.join(dir, manifestName));
    };

    if (await ledger.hasImported(manifest.batchId)) {
      await move(archiveDir); // a redelivered file: harmless, just tidy up
      continue;
    }
    try {
      const content = await readFile(dataPath, "utf8");
      if (sha256(content) !== manifest.sha256) throw new Error("checksum mismatch");
      const lines = parseCsv(content);
      if (lines.length !== manifest.recordCount) {
        throw new Error(`expected ${manifest.recordCount} records, found ${lines.length}`);
      }
      await ledger.recordImport(manifest.batchId, lines);
      await move(archiveDir);
      imported.push(manifest.batchId);
    } catch (error) {
      console.error(`batch ${manifest.batchId} quarantined:`, error);
      await move(quarantineDir);
    }
  }
  return imported;
}
```

每一方的一个调度器调用这些函数。在生产者一方，一个作业在营业日结束后运行：

```typescript
const lines = await loadShippableOrderLines("2026-12-10");
const manifest = await exportOrders("/srv/outbox/warehouse", "2026-12-10", lines);
console.info(`exported ${manifest.recordCount} lines as ${manifest.batchId}`);
// An SFTP sync job then copies the outbox to the warehouse, data file first, manifest last.

declare function loadShippableOrderLines(businessDate: string): Promise<OrderLine[]>;
```

有三个细节承载着可靠性。重命名让发布变成原子的。清单让完整性变得可检查，即使传输方式（SFTP、一个同步工具、一个拿着 U 盘的人）无法保证它。而以 `batchId` 为键的台账让导入变成[幂等的](https://en.wikipedia.org/wiki/Idempotence)，所以一个被投递了两次的文件只会被导入一次。台账必须在与导入的数据行相同的数据库事务中记录批次，否则在两者之间发生的一次崩溃会重新引入重复。

## 何时使用

- 另一方只能交换文件：一个遗留系统、一个套装应用程序、一个合作伙伴的批处理接口，或者一个监管机构的报送格式。
- 你在跨越一条组织边界，在那里 SFTP 或一个对象存储桶是获批的渠道。
- 数据天然就是一个批次（日终结算、工资发放、价格表、夜间库存快照），而业务方能接受数小时的延迟。
- 数据量大到批量传输比逐条记录的调用要好上几个数量级。
- 你在为一个分析流水线或数据湖提供数据，在那里列式格式的文件是原生的工作单位。

## 何时不使用

- 业务需要在几秒或几分钟内拿到数据：商品页面上的库存水平、支付授权、欺诈检查。使用[消息传递](../消息传递/)或[远程过程调用](../远程过程调用/)。
- 两个应用程序必须在同一时刻就同一份数据达成一致，例如两个绝不能同时卖出最后一件商品的系统。这需要一个单一的事实来源，例如一个[共享数据库](../共享数据库/)，或者对拥有该数据的服务进行一次调用。
- 你控制着双方，而它们已经共享了一个消息代理。为了避免使用它而写文件，只会徒劳地增加调度、清理和监控。
- 数据是一连串小的、独立的变化。把它们批量放进文件会增加延迟，并把一条坏记录变成一个坏文件。
- 负载很大，但对话是细粒度的。改为把大的部分放进存储，并用[凭据检查](../存单/)传递一个引用。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 几乎适用于任何平台、语言或套装产品 | 延迟受日程的限制，常常是数小时 |
| 最小的耦合：只共享文件格式和位置 | 在两次运行之间，数据会逐渐失去同步 |
| 对于批量数据很高效；文件可以很好地压缩和流式传输 | 完整性、重复和顺序都是你的问题 |
| 易于检查、重放，并可为审计而归档 | 失败被发现得很晚，常常是由一位业务用户发现的 |
| 每一方都按照它自己的日程运行，并且可以离线 | 命名、清理和保留约定需要治理 |
| 天然适合跨公司和受监管的交换 | 模式的变化需要协调的发布或带版本的格式 |

核心矛盾在于解耦与新鲜度之间。文件传输给了你四种集成风格中最松散的耦合：两个应用程序除了一个格式之外不共享任何东西，而任何一方都可以停机数小时而不被另一方察觉。代价是这些系统在两次运行之间对世界的看法并不一致，而你只有在下一个文件迟到或出错时才会发现问题。你可以缩短间隔（每小时一个文件，然后每五分钟一个），但在这条路上的某个地方，你就是在构建一个缓慢的、手工打造的消息系统，而真正的[消息传递](../消息传递/)就成了更好的工具。

## 实现要点

- **显式地发出完整性信号。** 使用临时名称加重命名、一个清单或“完成”标记文件，或者一条带有计数的尾记录。永远不要依赖于“文件停止增长了”。
- **让导入保持幂等。** 在消费者的数据库中，在与导入的数据相同的事务中，记录已处理的批次标识符。这是[幂等接收者](../幂等接收者/)在文件世界中的版本。
- **为格式标注版本。** 在清单或标题行中包含一个格式版本，并让消费者在迁移期间同时接受当前版本和上一个版本。
- **精确地规定格式。** “CSV”不是一份规范。写下编码、分隔符、引号规则、换行符、日期和小数格式以及时区。[RFC 4180](https://www.rfc-editor.org/rfc/rfc4180) 是 CSV 的一个有用的基准。
- **在可能的时候偏爱完整快照。** 每晚一份完整快照是可以自我修复的；而一连串增量文件只要丢失了一个增量，就会永远损坏。增量需要序列号和缺口检测。
- **隔离，而不是丢弃。** 把无效的文件移到一边，发出告警，并保留它们以供诊断。
- **监控缺失。** 最常见的失败是一个永远不会到达的文件。当预期的文件迟到时就发出告警，而不仅仅是在处理失败时。
- **事件驱动的提取。** 对象存储可以在一个文件落地时通知消费者（例如 Amazon S3 事件通知），这在保留文件契约的同时消除了轮询的延迟。
- **测试。** 保留一组黄金文件，包括格式错误的文件，并在持续集成中让导入者针对它们运行。

## 已知应用

- 零售商与供应商之间的 EDI 交换，使用通过 SFTP 或 AS2（[RFC 4130](https://www.rfc-editor.org/rfc/rfc4130)）发送的 ANSI X12 或 UN/EDIFACT 文档。
- 美国自动清算所网络，它以 Nacha 格式的批处理文件来转移付款。
- 公司与其服务提供商之间的工资、福利和银行对账单数据流。
- 数据湖的摄取，在那里上游系统把 Parquet 或 CSV 文件落地到对象存储中，供下游作业使用。
- 集成框架直接提供了这种风格，例如 Apache Camel 的 File 和 FTP 组件，以及 Spring Batch 的文件读取器和写入器。

## 相关模式

- [共享数据库](../共享数据库/)：用文件的解耦换取一个单一的、始终一致的存储的集成风格。
- [远程过程调用](../远程过程调用/)：当一个应用程序需要另一个应用程序立即行动并回答时所用的风格。
- [消息传递](../消息传递/)：保留了文件传输的解耦、同时快速而可靠地移动小单位数据的风格。
- [凭据检查](../存单/)：把消息传递与存储的文件结合起来，传递一个引用而不是一个大的负载。
- [幂等接收者](../幂等接收者/)：让重复的文件投递变得安全的技术。
- [轮询消费者](../轮询消费者/)：一个定时导入作业在消费者一方的行为。
- [消息转换器](../消息转换器/)：每一个应用程序的模型与共享格式之间的转换。
- [规范数据模型](../规范数据模型/)：一种共享的格式，它让许多文件接口不必各自发明自己的格式。

## 参考文献与延伸阅读

- Gregor Hohpe 和 Bobby Woolf，*Enterprise Integration Patterns: Designing, Building, and Deploying Messaging Solutions*，Addison-Wesley，2003 年。这个模式以及四种集成风格的出处。<https://www.informit.com/store/enterprise-integration-patterns-designing-building-9780321200686>
- Gregor Hohpe 和 Bobby Woolf，“File Transfer”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/FileTransferIntegration.html>
- Gregor Hohpe 和 Bobby Woolf，“Integration Styles”，Enterprise Integration Patterns 网站。<https://www.enterpriseintegrationpatterns.com/patterns/messaging/IntegrationStylesIntro.html>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。关于批处理的章节讲述了大规模的基于文件的数据流。<https://dataintensive.net/>
- Y. Shafranovich，“Common Format and MIME Type for Comma-Separated Values (CSV) Files”，RFC 4180，2005 年。<https://www.rfc-editor.org/rfc/rfc4180>
- D. Moberg 和 R. Drummond，“MIME-Based Secure Peer-to-Peer Business Data Interchange Using HTTP, Applicability Statement 2 (AS2)”，RFC 4130，2005 年。<https://www.rfc-editor.org/rfc/rfc4130>
- Apache Camel 文档，“File”组件。<https://camel.apache.org/components/latest/file-component.html>
- Spring Batch 项目文档。<https://spring.io/projects/spring-batch>
- Wikipedia，“Managed file transfer”。<https://en.wikipedia.org/wiki/Managed_file_transfer>
