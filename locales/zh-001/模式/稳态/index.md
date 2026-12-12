---
title: 稳态
slug: 稳态
category: resilience
kind: pattern
summary: 对于每一个会累积某种资源（例如数据、日志、缓存条目或文件）的机制，都构建一个相匹配的回收它的机制，使系统可以在无需人工清理的情况下无限期地运行。
aliases:
  - 自清理系统
  - Self-Cleaning System
tags:
  - stability
  - operations
  - data-retention
  - capacity
related:
  - 静态稳定性
  - 舱壁
  - 健康端点监控
  - 旁路缓存
  - 减载
  - 看门狗定时器
  - 幂等键
---
# 稳态

## 概要

稳态是一种确保一个系统可以运行好几个月而无需任何人登录进去整理它的纪律。每一种会随着时间增长的资源，例如数据库行、日志文件、缓存条目、临时文件、队列和会话，都有一个相匹配的自动机制，以它累积的速率移除或回收它。Michael Nygard 在 *Release It!* 中为这个模式命名，把它与断路器和舱壁一起列为核心稳定性模式之一。

## 别名

没有被广泛使用的其他名称。团队常常以它的组成部分来描述这种做法：保留策略、数据清除、日志轮转、有界缓存，以及存活时间（TTL）。

## 意图

让资源消耗随着时间保持平稳，使一个今天健康的系统在运行一年之后仍然健康，并使运维人员不需要手动干预来阻止它被填满。

## 问题

一个订单服务已经平稳地运行了八个月。在一个星期六的 03:12，它停止接受订单了。数据库卷满了。

事后分析发现了三处没有人计划过的缓慢泄漏。`idempotency_keys` 表记录了每一个请求的键，以便让客户端的重试是安全的，它有 4.1 亿行，除了最近一天的数据之外全都没用了。应用程序为每一个请求向本地磁盘写入一行调试日志，而从来没有任何东西删除这些文件。还有一个进程内的映射“为了速度”缓存客户档案，却没有大小限制，所以进程的内存每天都会增长一点，直到容器被杀死并重启，而每一个人都以为那是一个神秘的平台问题。

这些都不是通常意义上的缺陷。每一个功能都按照设计工作。所缺少的是每一个设计的后一半：拿走前一半所添加的东西的那一部分。在此之前，这个缺口是由人来填补的。曾经有人每隔几周就会通过 SSH 登录进去删除旧的日志，直到他们调到了别的团队。

Nygard 在这里还提出了一个进一步的观点：对一台生产服务器的每一次手动干预都是一个风险。一个在凌晨 3 点在错误的目录中运行 `rm` 的疲惫的运维人员也会造成中断。一个需要定期人工清理的系统是双重脆弱的。

## 背景与制约因素

- **累积起初是看不见的。** 一张每周增长 1 GB 的表在每一次测试和每一次评审中看起来都没问题，而只会在几个月之后在生产环境中失败。
- **测试运行几分钟，生产环境运行几个月。** 负载测试很少运行得足够长，以暴露缓慢的增长。
- **数据常常有业务价值或法律义务。** 你不能简单地删除所有旧的东西；有些记录必须保留，而有些必须依法删除。
- **清理有它自己的代价。** 一次性删除 4 亿行会锁住表并让磁盘饱和，所以清除必须是渐进的。
- **无界的缓存感觉像是免费的性能。** 直到它们变成一次出于好意的[内存泄漏](https://en.wikipedia.org/wiki/Memory_leak)。
- **人是一种糟糕的回收机制。** 手动清理会被遗忘、不一致，并且在生产系统上是有风险的。

## 解决方案

盘点系统所累积的每一种资源，并为每一种资源决定它如何以及何时被回收。然后把那种回收实现为应用程序或平台的一部分，自动地、持续地运行，并带有它自己的监控。

通常的累积者及其对应物：

- **数据库记录**：用一个由应用程序拥有的作业、一个 TTL 索引，或者让你可以一次性删除整个时间范围的分区，按时长进行清除或归档。
- **日志文件**：按大小和时长进行轮转，限制总的磁盘使用量，并把日志从主机发送到一个有着它自己保留策略的中央存储。参见[日志轮转](https://en.wikipedia.org/wiki/Log_rotation)。
- **内存中的缓存**：按条目数或内存大小为它们设定边界，并给条目一个存活时间。
- **会话、令牌、锁和租约**：给每一个都设定一个到期时间，使被放弃的那些自行消失。
- **临时文件和上传**：在一个 `finally` 块中清理它们，并运行一个清扫程序，处理崩溃留下来的任何东西。
- **队列和死信队列**：设定消息保留期，并对时长发出告警，使没有任何东西会永远等待。

参与者有：

- **累积者**：任何创建持久的或长期存在的状态的功能。
- **回收者**：以相匹配的速率移除那种状态的作业、策略或数据结构。
- **保留策略**：一条关于每一种数据保留多久的书面规则，与业务和法务团队达成一致。
- **监视器**：显示回收者是否跟得上的指标和告警，例如表的大小、最老的行的时长、磁盘使用量和缓存大小。

关键的测试是针对每一种资源的一个简单问题：“如果这个系统在没有任何人接触它的情况下运行一年，这个东西会不会一直增长？”如果答案是肯定的，设计就还没有完成。

Nygard 的建议还包括一条文化上的规则：用应用程序逻辑而不是临时脚本来清除数据。应用程序知道哪些行可以安全地删除、哪些行仍然被其他记录引用，以及哪些删除必须级联。一个 DBA 的一次性 `DELETE` 则不知道。

## 结构

```mermaid
flowchart LR
    subgraph App[Order service]
        W[Request handlers] -->|insert| T[(idempotency_keys)]
        W -->|append| L[Local log files]
        W -->|put| C[Profile cache]
        J[Janitor scheduler] -->|batched DELETE by age| T
        C -->|LRU + TTL eviction| C
    end
    L -->|rotate and ship| S[(Central log store with retention)]
    J -->|rows purged, oldest row age| M[Metrics and alerts]
    C -->|size, evictions| M
```

请求处理器添加行、日志行和缓存条目。这些流中的每一个都有一个对应物：一个以小批次删除过期行的清洁作业、一个按大小和时长进行驱逐的缓存，以及一条轮转本地文件并把它们发送到一个有着它自己保留期的存储的日志管道。每一个回收者都向指标报告，所以一个悄无声息地停止工作的回收者，会在它变成一次中断之前，在一个仪表板上显示为一个不断增长的数字。

## 示例

这个 TypeScript 示例展示了订单服务的两个回收者：一个用于进程内数据的、带有 TTL 的有界缓存，以及一个运行批量清除作业、不会重叠并报告它所做之事的清洁器。日志轮转留给平台处理，正如代码之后所描述的那样。

```typescript
export class BoundedTtlCache<K, V> {
  private readonly entries = new Map<K, { value: V; expiresAt: number }>();

  constructor(
    private readonly maxEntries: number,
    private readonly ttlMs: number,
    private readonly now: () => number = Date.now,
  ) {}

  get(key: K): V | undefined {
    const entry = this.entries.get(key);
    if (!entry) return undefined;
    if (entry.expiresAt <= this.now()) {
      this.entries.delete(key);
      return undefined;
    }
    this.entries.delete(key); // re-insert to mark as most recently used
    this.entries.set(key, entry);
    return entry.value;
  }

  set(key: K, value: V): void {
    this.entries.delete(key);
    this.entries.set(key, { value, expiresAt: this.now() + this.ttlMs });
    while (this.entries.size > this.maxEntries) {
      const oldest = this.entries.keys().next();
      if (oldest.done) break;
      this.entries.delete(oldest.value);
    }
  }

  get size(): number {
    return this.entries.size;
  }
}

export interface Sweeper {
  name: string;
  intervalMs: number;
  sweep(signal: AbortSignal): Promise<number>; // returns items recycled
}

export class Janitor {
  private readonly timers = new Map<string, ReturnType<typeof setTimeout>>();
  private readonly controller = new AbortController();

  constructor(
    private readonly sweepers: readonly Sweeper[],
    private readonly report: (name: string, recycled: number, error?: unknown) => void,
  ) {}

  start(): void {
    for (const sweeper of this.sweepers) this.schedule(sweeper, Math.random() * sweeper.intervalMs);
  }

  stop(): void {
    this.controller.abort();
    for (const timer of this.timers.values()) clearTimeout(timer);
  }

  private schedule(sweeper: Sweeper, delayMs: number): void {
    if (this.controller.signal.aborted) return;
    const timer = setTimeout(async () => {
      try {
        const recycled = await sweeper.sweep(this.controller.signal);
        this.report(sweeper.name, recycled);
      } catch (error) {
        this.report(sweeper.name, 0, error);
      } finally {
        this.schedule(sweeper, sweeper.intervalMs); // next run starts after this one ends
      }
    }, delayMs);
    this.timers.set(sweeper.name, timer);
  }
}
```

现在订单服务把它们接入进来。清除以每批 5,000 个的方式删除过期的幂等键，在批次之间有一个暂停，所以数据库永远不会看到一个巨大的事务，并且它会在服务关闭时提前停止。

```typescript
interface Db {
  query(sql: string, params?: unknown[]): Promise<{ rowCount: number }>;
}

interface CustomerProfile { customerId: string; tier: "standard" | "gold"; defaultAddressId: string }

declare const db: Db;
declare const metrics: { gauge(name: string, value: number): void; count(name: string, value: number): void };

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const profileCache = new BoundedTtlCache<string, CustomerProfile>(50_000, 10 * 60_000);

const purgeIdempotencyKeys: Sweeper = {
  name: "idempotency-keys",
  intervalMs: 5 * 60_000,
  async sweep(signal) {
    const batchSize = 5_000;
    let total = 0;
    while (!signal.aborted) {
      const { rowCount } = await db.query(
        `DELETE FROM idempotency_keys
          WHERE id IN (
            SELECT id FROM idempotency_keys
            WHERE created_at < now() - interval '48 hours'
            ORDER BY created_at
            LIMIT $1)`,
        [batchSize],
      );
      total += rowCount;
      if (rowCount < batchSize) break;
      await sleep(250); // let replication and other queries catch up
    }
    return total;
  },
};

const abandonedCarts: Sweeper = {
  name: "abandoned-carts",
  intervalMs: 60 * 60_000,
  async sweep() {
    // Archive first, then delete: carts feed a marketing report kept for 90 days.
    await db.query(`INSERT INTO cart_archive SELECT * FROM carts WHERE updated_at < now() - interval '30 days' ON CONFLICT DO NOTHING`);
    const { rowCount } = await db.query(`DELETE FROM carts WHERE updated_at < now() - interval '30 days'`);
    return rowCount;
  },
};

const janitor = new Janitor([purgeIdempotencyKeys, abandonedCarts], (name, recycled, error) => {
  metrics.count(`janitor.${name}.recycled`, recycled);
  if (error) console.error(`janitor ${name} failed`, error);
});

janitor.start();
setInterval(() => metrics.gauge("profile_cache.size", profileCache.size), 30_000).unref();
process.once("SIGTERM", () => janitor.stop());
```

日志在代码之外处理。服务写入标准输出，容器运行时限制本地的日志文件（例如，带有 `max-size` 和 `max-file` 选项的 Docker `json-file` 驱动），而一个日志发送器把它们转发到一个有着 30 天保留策略的中央存储。在一台传统的主机上，`logrotate` 或者 systemd 日志的大小限制扮演同样的角色。无论机制是什么，它都在版本控制之下的代码或配置中被配置一次，而不是由一个人记住。

## 何时使用

- 任何长时间运行的服务或数据存储。在实践中，这是一个默认要求，而不是一个选项。
- 记录历史的功能：审计线索、幂等键、事件日志、通知、会话。
- 进程内的缓存和记忆化表，它们从第一天起就需要大小和时长的限制。
- 在本地写入文件的系统：日志、上传、导出、临时工作文件。
- 必须遵守数据保护规则的系统，在那里按时删除数据既是一项运维要求，也是一项法律要求。

## 何时不使用

- 短暂存在的进程，例如一个批处理作业或一次无服务器函数调用，在那里运行时会在结束时丢弃一切。不过，它们的外部输出仍然需要保留策略。
- 按照设计必须被永远保留的数据，例如一个不可变的分类账，或者一个作为记录系统的事件存储。规划容量增长和归档层级，而不是删除。
- 当一个托管服务已经为你强制执行了保留策略时（例如，一个配置了保留期的消息代理）。不要构建第二个相互冲突的清除；只需监控第一个。
- 将会被丢弃的早期原型。无论如何都要把累积者写下来，使这份清单在原型存活下来时已经存在。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 系统可以在没有手动清理的情况下无限期地运行 | 清除作业会增加负载，并需要调优以避免锁争用 |
| 消除了一类慢性发作的中断（磁盘写满、内存增长） | 删除数据是不可逆的；一条错误的规则会丢失信息 |
| 通过让表保持很小来让查询保持快速 | 保留规则需要业务和法务负责人的同意 |
| 减少了对生产环境的有风险的人工访问 | 更多需要监控、测试和保持运行的后台作业 |
| 让容量规划变得可预测 | 有界缓存的命中率比无界缓存更低 |

核心矛盾在于保留数据与保持系统健康之间。每一行、每一行日志和每一个缓存条目都是因为有人可能需要它才被保留的；而每一个也都永远要耗费磁盘、内存和查询时间。用针对每一种数据类型的显式保留策略、在历史很重要的地方把数据归档到更廉价的存储，以及像对待创建数据的功能一样认真地监控回收者，来化解这一矛盾。

## 实现要点

- **以小批次进行清除。** 一个巨大的 `DELETE` 可能会锁住一张表，让事务日志膨胀，并让副本滞后。一次删除几千行，暂停，然后重复。
- **对时间序列数据优先使用删除分区。** 按天或按月进行分区，把清除变成删除一个分区，而这几乎是瞬间完成的。PostgreSQL 的声明式分区直接支持这一点。
- **在可用的地方使用内建的过期机制。** MongoDB 的 TTL 索引、Redis 的 `EXPIRE` 以及对象存储的生命周期规则，无需自定义作业就能回收数据。
- **监控回收者，而不仅仅是资源。** 追踪最老的行的时长，以及每一次运行所清除的项目数。否则一个停止运行的清洁器在磁盘被填满之前都是不可见的。
- **避免重叠的运行。** 在上一次运行完成之后再安排下一次运行，就像示例所做的那样；如果许多实例共享一个数据库，就使用一个分布式锁或[领导者选举](../领导者选举/)。
- **为每一个内存中的结构设定边界。** 用作缓存的映射、重试队列和每客户端的缓冲区都需要限制。一个[舱壁](../舱壁/)限制并发；稳态则限制增长。
- **用时间旅行进行测试。** 把一个时钟注入缓存，并针对一个预先填充了“旧”行的数据库运行清除作业。以加速的速率进行的长时间浸泡测试也能揭示增长。
- **把它与静态稳定性区分开来。** [静态稳定性](../静态稳定性/)意味着一个系统在一个依赖失败时继续工作，而无需做出改变；稳态意味着它随着时间的推移继续工作，而无需照料。两者都在不同的维度上减少意外。

## 已知应用

- Michael Nygard 的 *Release It!* 把稳态作为一个稳定性模式进行了介绍，以数据清除、日志轮转和缓存限制作为它的主要示例。
- 数据库产品提供了保留机制：MongoDB 的 TTL 索引、Redis 的键过期、Apache Cassandra 的每行 TTL，以及 PostgreSQL 中的分区删除。
- 诸如 Amazon S3 之类的对象存储提供了按时长使对象过期或归档的生命周期规则。
- Linux 发行版提供了 `logrotate`，而 systemd-journald 对日志强制执行大小和时长的限制。
- Kubernetes 在节点上轮转容器日志，并对未使用的镜像和已终止的容器进行垃圾回收。

## 相关模式

- [静态稳定性](../静态稳定性/)：在依赖失败之下的稳定性，而稳态是随着时间的稳定性。
- [舱壁](../舱壁/)：限制并发的资源使用，补充了稳态对累积资源的限制。
- [健康端点监控](../健康端点监控/)：可以呈现回收者的健康状况，例如清除滞后或磁盘使用量。
- [旁路缓存](../旁路缓存/)：它所引入的缓存需要大小限制和 TTL 才能保持稳定。
- [幂等键](../幂等键/)：存储必须过期的键，是无限制增长的一个常见来源。
- [看门狗定时器](../看门狗定时器/)：捕获停止取得进展的进程，这是另一种缓慢的失败。
- [减载](../减载/)：限制传入的工作，而稳态限制被保留的状态。

## 参考文献与延伸阅读

- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年，“Stability Patterns”一章，“Steady State”一节。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 1 版，Pragmatic Bookshelf，2007 年。
- Betsy Beyer、Chris Jones、Jennifer Petoff 和 Niall Richard Murphy（编），*Site Reliability Engineering*，O'Reilly，2016 年，第 5 章“Eliminating Toil”。<https://sre.google/sre-book/eliminating-toil/>
- Colm MacCárthaigh，“Reliability, constant work, and a good cup of coffee”，Amazon Builders' Library。<https://aws.amazon.com/builders-library/reliability-and-constant-work/>
- MongoDB 文档，“TTL Indexes”。<https://www.mongodb.com/docs/manual/core/index-ttl/>
- Redis 文档，`EXPIRE` 命令。<https://redis.io/docs/latest/commands/expire/>
- PostgreSQL 文档，“Table Partitioning”。<https://www.postgresql.org/docs/current/ddl-partitioning.html>
- Amazon S3 用户指南，“Managing the lifecycle of objects”。<https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lifecycle-mgmt.html>
- Wikipedia，“Log rotation”。<https://en.wikipedia.org/wiki/Log_rotation>
