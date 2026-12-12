---
title: 单体持久化
slug: 单体持久化
category: anti-patterns
kind: anti-pattern
summary: 把一个应用程序产生的每一种数据都存储在一个数据存储之中，于是不相关的工作负载争夺同样的资源，而没有一种能得到它所需要的存储。
aliases:
  - 单体持久化
  - 一个数据库存放一切
  - 一种存储适用所有
  - One Database for Everything
  - Single Store Fits All
tags:
  - performance
  - cloud
  - data-storage
  - scalability
related:
  - 多语言持久化
  - 繁忙数据库
  - 共享数据库
  - 每服务一个数据库
  - 命令查询职责分离
  - 事务发件箱
  - 物化视图
  - 分片
---
# 单体持久化

## 概要

单体持久化意味着把一个应用程序的所有数据，无论其形态、数量或访问模式如何，都放进一个单一的数据存储之中，通常是团队一开始使用的那个[关系型数据库](https://en.wikipedia.org/wiki/Relational_database)。订单、审计日志、会话状态、点击流事件、上传的文档和搜索索引全都共享一组 CPU 核心、一块磁盘、一个锁管理器和一个连接限制。这个存储变成了一个瓶颈，而一阵廉价的、低价值的写入（日志行、遥测数据）可能会拖慢那些昂贵的、高价值的写入（结账）。

## 别名

这个名称来自 Microsoft 的 Azure 性能反模式目录。团队把它描述为“一个数据库存放一切”、“数据库就是集成点”，或者干脆就是“那个大 Postgres”。它与[共享数据库](../共享数据库/)集成风格有重叠之处，但侧重点不同：共享数据库关乎的是几个应用程序通过一个模式耦合在一起，而单体持久化关乎的是一个应用程序把非常不同的工作负载强行塞进一个存储之中。

## 症状

- **不相关的功能相互拖慢。** 每当市场团队的分析作业运行时，或者在一次部署之后紧接着一阵日志写入的突发时，结账延迟就会上升。
- **数据库在每一次事故中都是最热的资源。** CPU、每秒 I/O 操作数或日志写入吞吐量被占满，然而没有任何一个单独的查询看起来是昂贵的。
- **有些表增长得比其余的快得多。** 一张 `audit_log` 或 `events` 表持有 95% 的行和大部分的写流量，而核心业务表却很小。
- **锁和闩锁的争用。** 在高峰期，数据库的等待统计中出现了对事务日志、索引页或行锁的等待。
- **形态错误的别扭数据。** 存储在表列中的大型二进制对象，通过全表扫描来查询的 JSON Blob，以一个不断增长的时间戳为索引的时间序列数据，以及用 `LIKE '%term%'` 完成的全文搜索。
- **扩展意味着一台更大的机器。** 任何人唯一会去拉动的杠杆就是对那一个数据库进行纵向扩展，而每一步都比上一步更贵。

## 成因

- **它是从小规模开始的。** 对于一个新产品来说，一个单一的关系型数据库是一个明智的默认选择。每一种新的数据都被添加到那里，因为连接字符串已经存在了。
- **事务让人感觉更安全。** 在同一个事务中写入订单及其审计条目，提供了没有人想要放弃的强一致性，即使审计条目并不需要它。
- **对新技术的运维恐惧。** 运行第二个存储意味着要为一个新东西准备备份、监控、访问控制和值班知识。
- **没有人从整体上负责数据模型。** 各个功能独立地添加表；没有人退后一步，问一问哪些数据应该放在一起。
- **在运营存储中满足报表需求。** 分析师直接查询生产环境，因为没有数据仓库或只读副本。

## 后果

- **工作负载之间的争用。** 大量的、低价值的写入与关键的事务共享事务日志、缓冲池和 I/O 预算。
- **不匹配的存储。** 关系型引擎在事务性记录方面非常出色，而对于 Blob、只追加的时间序列或搜索来说则性价比很低。你付出高昂的价格，以一种对数据服务得很糟糕的形式来存储它。
- **有限的扩展选项。** 你无法独立于订单工作负载来扩展审计工作负载。一切要么一起扩展，要么都不扩展。
- **更大的爆炸半径。** 一次失控的迁移、一个长时间的锁，或者一块被日志填满的磁盘，会让整个应用程序瘫痪。
- **更慢的维护。** 备份、恢复、索引重建和模式迁移需要更长的时间，因为数据库持有的数据远远超过了核心领域所需要的。

## 示例

一家网上商店为每一次结账记录一个订单、一条审计跟踪条目和一个分析事件。三者都进入同一个关系型数据库，在同一个事务之中。

```typescript
import { Pool, type PoolClient } from "pg";

interface Order {
  id: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

const db = new Pool({ connectionString: process.env.DATABASE_URL, max: 20 });

export async function placeOrder(order: Order, requestMeta: { ip: string; userAgent: string }): Promise<void> {
  const client: PoolClient = await db.connect();
  try {
    await client.query("BEGIN");
    await client.query("INSERT INTO orders (id, customer_id, status) VALUES ($1, $2, 'placed')", [order.id, order.customerId]);
    for (const line of order.lines) {
      await client.query(
        "INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents) VALUES ($1, $2, $3, $4)",
        [order.id, line.sku, line.quantity, line.unitPriceCents],
      );
    }
    // Audit trail: append-only, kept for seven years, rarely read.
    await client.query(
      "INSERT INTO audit_log (entity, entity_id, action, payload, at) VALUES ('order', $1, 'placed', $2, now())",
      [order.id, JSON.stringify(order)],
    );
    // Clickstream analytics: high volume, read only by nightly reports.
    await client.query(
      "INSERT INTO analytics_events (type, customer_id, ip, user_agent, payload, at) VALUES ('checkout', $1, $2, $3, $4, now())",
      [order.customerId, requestMeta.ip, requestMeta.userAgent, JSON.stringify(order)],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
```

同一张 `analytics_events` 表还接收来自其他端点的页面浏览、搜索查询和产品曝光，每分钟几万行。在一次促销期间，事务日志被分析数据的插入所填满，订单事务排在它们后面等待，而结账延迟变成了三倍。一份扫描 `analytics_events` 的夜间报表把订单表从缓冲区缓存中挤了出去，所以早上的头几次结账也很慢。

## 重构后的方案

按照数据的使用方式把它们分开，并给每一种数据一个适合它的存储。这是为了应对一个经过测量的问题而应用的[多语言持久化](../多语言持久化/)。让事务性的核心保持关系型；把只追加的、大量的或形态不同的数据移到别处。

```typescript
import { Pool } from "pg";

interface Order {
  id: string;
  customerId: string;
  lines: { sku: string; quantity: number; unitPriceCents: number }[];
}

interface DomainEvent {
  id: string;
  type: string;
  occurredAt: string;
  payload: unknown;
}

// Analytics events go to a stream or log store built for high-volume appends.
interface EventStream {
  publish(topic: string, events: DomainEvent[]): Promise<void>;
}

const orders = new Pool({ connectionString: process.env.ORDERS_DATABASE_URL, max: 20 });

export async function placeOrder(order: Order): Promise<void> {
  const client = await orders.connect();
  try {
    await client.query("BEGIN");
    await client.query("INSERT INTO orders (id, customer_id, status) VALUES ($1, $2, 'placed')", [order.id, order.customerId]);
    await client.query(
      `INSERT INTO order_lines (order_id, sku, quantity, unit_price_cents)
       SELECT $1, l.sku, l.quantity, l.unit_price_cents
       FROM jsonb_to_recordset($2::jsonb) AS l(sku text, quantity int, unit_price_cents int)`,
      [order.id, JSON.stringify(order.lines.map((l) => ({ sku: l.sku, quantity: l.quantity, unit_price_cents: l.unitPriceCents })))],
    );
    // One small outbox row replaces the audit and analytics inserts.
    await client.query(
      "INSERT INTO outbox (id, type, payload) VALUES (gen_random_uuid(), 'OrderPlaced', $1)",
      [JSON.stringify(order)],
    );
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}

// A relay drains the outbox to the event stream. Audit and analytics consumers
// subscribe and write to their own stores (object storage, a columnar warehouse).
export async function relayOutbox(stream: EventStream, batchSize = 500): Promise<number> {
  const client = await orders.connect();
  try {
    await client.query("BEGIN");
    const { rows } = await client.query<{ id: string; type: string; payload: unknown; created_at: Date }>(
      "SELECT id, type, payload, created_at FROM outbox ORDER BY created_at LIMIT $1 FOR UPDATE SKIP LOCKED",
      [batchSize],
    );
    if (rows.length > 0) {
      await stream.publish(
        "orders",
        rows.map((r) => ({ id: r.id, type: r.type, occurredAt: r.created_at.toISOString(), payload: r.payload })),
      );
      await client.query("DELETE FROM outbox WHERE id = ANY($1::uuid[])", [rows.map((r) => r.id)]);
    }
    await client.query("COMMIT");
    return rows.length;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
```

那些从一开始就不需要事务的页面浏览和搜索事件完全绕过了数据库：那些端点直接发布到事件流。在下游：

- **审计消费者**把事件写入按日期分区的、只追加的、不可变的对象存储之中，并带有一个与七年要求相匹配的保留策略。它便宜、持久，并且从不与结账相互竞争。
- **分析消费者**把事件加载到一个列式数据仓库之中，夜间报表在那里运行，远离运营数据库。
- **会话状态**被移到一个带有过期时间的键值存储之中，而产品图片从一个 `bytea` 列被移到一个内容分发网络后面的对象存储之中。

[事务发件箱](../事务发件箱/)保留了那个重要的保证（一个订单永远不会在没有它的事件的情况下被下达），同时把繁重的数据移了出去。关于迁移的一些指导：

- **在拆分之前进行测量。** 使用数据库的统计数据来找出哪些表承担了最多的写入、I/O 和存储。首先移走最大的、事务性最弱的工作负载。
- **问一问每一份数据真正需要什么样的一致性。** 审计和分析通常能够容忍几秒钟的延迟。库存预留通常不能。
- **计算运维成本。** 每一个新的存储都需要备份、监控、安全和专业知识。两三个精心选择的存储常常胜过七个。
- **把读取也分开。** 当报表查询是问题所在时，一个只读副本或一个[物化视图](../物化视图/)可能就足够了，而无需改变数据被写入的地方。[命令查询职责分离](../命令查询职责分离/)把这种拆分正式化了。
- **当形态合适时，在一个存储内部进行分区。** 如果问题是一张巨大的表，而它的访问模式适合这个引擎，那么[分片](../分片/)或表分区可能比一种新技术更简单。

## 何时使用

一个单一的存储常常是正确的、有意为之的选择：

- **早期的产品和小团队。** 一个运行良好的关系型数据库比好几个数据库更便宜，也更容易推理。等测量结果说需要拆分时再拆分。
- **确实需要跨实体事务的数据。** 如果法律要求审计条目必须与它所记录的变更原子地一起提交，那么把它们放在一起可能是正确的；考虑改为对这张表进行分区。
- **适度的、可预测的量。** 当总负载只是数据库容量的一小部分，并且增长缓慢时，争用不会出现。
- **一个已经能很好地适应好几种形态的存储。** 现代数据库提供了 JSON、全文搜索和分区。当工作负载很小时，使用这些功能是合理的。

## 何时不使用

- **当大量的、低价值的写入与关键的事务共享资源时。** 日志、遥测和点击流数据不应当与支付相互竞争。
- **当数据有着明显不同的形态时。** 大型二进制文件、时间序列、图和搜索索引各自都有为它们而构建的存储。
- **当保留要求差异巨大时。** 七年的审计数据不应当拖慢今天订单的备份。
- **当你需要独立的扩展时。** 如果一个工作负载必须在高峰期增长十倍，而另一个保持平稳，就把它们分开。
- **当报表查询针对运营存储运行时。** 把分析移到一个只读副本或数据仓库之中。

## 相关模式

- [多语言持久化](../多语言持久化/)：正面的模式；按照数据类型和访问模式来选择存储。
- [繁忙数据库](../繁忙数据库/)：一个兄弟反模式，关乎的是把太多的处理放进数据库之中，它常常与这个反模式一起出现。
- [共享数据库](../共享数据库/)：几个应用程序通过一个模式进行集成，这是一种不同但相关的耦合。
- [每服务一个数据库](../每服务一个数据库/)：微服务的变体，其中每一个服务拥有它自己的存储。
- [事务发件箱](../事务发件箱/)：当你把次要数据移出主存储时，保持一种原子性的交接。
- [命令查询职责分离](../命令查询职责分离/)：把写模型和读模型分离开来，常常放进不同的存储之中。
- [物化视图](../物化视图/)：预先计算读模型，使报表不再冲击事务性的表。
- [分片](../分片/)：当问题在于数量而不是形态时，把一个存储的数据分散到多个节点上。

## 参考文献与延伸阅读

- Microsoft，“Monolithic Persistence antipattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/monolithic-persistence/>
- Microsoft，“Busy Database antipattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/busy-database/>
- Martin Fowler，“PolyglotPersistence”，martinfowler.com，2011 年。<https://martinfowler.com/bliki/PolyglotPersistence.html>
- Pramod J. Sadalage 和 Martin Fowler，*NoSQL Distilled: A Brief Guide to the Emerging World of Polyglot Persistence*，Addison-Wesley，2012 年。
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly，2017 年。关于存储引擎、复制和派生数据的章节解释了为什么一个存储很少能适合每一种工作负载。
- Chris Richardson，“Pattern: Database per service”，microservices.io。<https://microservices.io/patterns/data/database-per-service.html>
- Chris Richardson，“Pattern: Transactional outbox”，microservices.io。<https://microservices.io/patterns/data/transactional-outbox.html>
- Wikipedia，“Polyglot persistence”。<https://en.wikipedia.org/wiki/Polyglot_persistence>
