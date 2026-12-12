---
title: 多余获取
slug: 多余获取
category: anti-patterns
kind: anti-pattern
summary: 一个操作获取的数据超过了它所需要的，例如每一列、每一行或者一整个对象图，然后在应用程序代码中丢弃其中的大部分。
aliases:
  - 多余获取
  - 过度获取
  - SELECT 星号
  - Overfetching
  - SELECT star
tags:
  - performance
  - databases
  - api-design
  - cloud
related:
  - n-1-查询问题
  - 频繁-i-o
  - 繁忙数据库
  - 分页
  - 部分响应
  - 延迟加载
  - 数据传输对象
  - 物化视图
---
# 多余获取

## 概要

多余获取是检索一个操作并不使用的数据。代码在只需要两列的时候选择了每一列，加载每一行然后在内存中过滤，拉取一整张表来计算一个总数，或者在界面只显示一个名称和一个价格的时候，调用一个返回完整对象的 API。每一个未被使用的字节仍然必须从磁盘中读取、保存在内存中、序列化、通过网络发送并被解析。在小规模时，这是看不见的；随着数据的增长，它成为一个系统变慢、成本变高的最常见原因之一。

## 别名

这个名称来自 Azure Architecture Center 中 Microsoft 关于云应用程序的性能反模式。在 API 讨论中，特别是围绕 [GraphQL](https://en.wikipedia.org/wiki/GraphQL) 的讨论中，同样的问题被称为过度获取（overfetching）。在 SQL 圈子里，人们会把 `SELECT *` 指为通常的罪魁祸首。它是[频繁 I/O](../频繁-i-o/)的镜像：啰嗦的代码发出太多小的请求，而多余获取发出的请求太大了。

## 症状

- **小界面对应大响应。** 一个显示 20 个产品名称的列表页面传输了好几兆字节的 JSON。
- **到处都是 `SELECT *` 和整个实体的加载。** 查询返回所有的列，包括调用方从未读取过的大型文本、JSON 或二进制列。
- **在应用程序代码中进行过滤、排序或聚合。** 应用程序获取行，然后对它们调用 `.filter`、`.sort`、`.slice` 或 `.reduce`，而这些工作数据库本可以借助一个索引完成。
- **应用层上的内存尖峰。** 进程为一个只返回少数几条记录的请求持有几万个对象，而垃圾回收的停顿时间不断增长。
- **相对于有用的结果，数据库 I/O 很高。** 查询统计显示，读取和返回的行数远远多于端点所输出的行数。覆盖索引无法被使用，因为每一列都被请求了。
- **网络出口成本。** 云账单显示数据库层与应用层之间，或者发往客户端的大量数据传输。
- **没有限制的端点。** 列表 API 返回每一条记录，而响应时间随着表的大小而增长。

## 成因

- **整个对象的便利。** ORM 和仓储让加载完整的实体变得很容易，而 `findAll()` 默认返回一切。
- **复用一个通用的端点。** 一个 `GET /products` 同时为管理界面、店面和移动应用提供服务，所以它返回所有这些所需东西的并集。
- **出于习惯在错误的层次中放置逻辑。** 熟悉应用程序语言的开发者在那里进行过滤和聚合，而不是编写 SQL。
- **对[繁忙数据库](../繁忙数据库/)的恐惧。** 那些被告知要“把逻辑放在数据库之外”的团队，把诸如 `WHERE`、`GROUP BY` 和 `SUM` 之类基于集合的工作移到了应用程序之中，而这是对那条建议的误读。
- **把预先加载作为 N+1 的全面修复。** 为每一个关联打开预先加载，通过加载页面并不显示的对象图来修复[N+1 查询问题](../n-1-查询问题/)。
- **未知的未来需求。** “返回一切；客户端以后可能会需要它”让人感觉很灵活，却让每一个请求都要为假想的用途付出代价。
- **很小的开发数据。** 只有 100 行数据时，`findAll().filter(...)` 是瞬间完成的。

## 后果

- **随着数据的增长，响应变得更慢。** 时间被花在读取、传输、反序列化和丢弃数据上。响应时间跟随的是表的大小，而不是结果的大小。
- **每一层上都浪费了资源。** 数据库 I/O 和缓冲区缓存、网络带宽、应用程序内存以及用于序列化的 CPU，全都随着所获取的东西而不是所使用的东西而增长。
- **失去的数据库优化。** 在应用程序中进行过滤妨碍了索引的使用，而选择所有的列妨碍了仅索引扫描。
- **更高的成本。** 云数据库、网络和无服务器函数按照 I/O、传输的数据、内存或持续时间计费。
- **数据暴露的风险。** 向客户端返回整个对象可能会泄露客户端不应该看到的字段，例如内部备注、成本价格或个人数据，即使用户界面隐藏了它们。
- **脆弱的契约。** 客户端开始依赖于那些被意外返回的字段，使之后修改模式变得很困难。

## 示例

一个商品销售仪表盘显示一个类别中过去 30 天内最畅销的产品，以及这个类别的总收入。服务使用一个返回完整实体的仓储。

```typescript
interface Product {
  id: string;
  name: string;
  category: string;
  description: string;      // long marketing text
  specificationsJson: string; // often tens of kilobytes
  costCents: number;        // confidential
  priceCents: number;
}

interface Sale { id: string; productId: string; quantity: number; amountCents: number; soldAt: Date }

interface Repository<T> { findAll(): Promise<T[]> }

export interface TopSeller { productId: string; name: string; revenueCents: number }

export class MerchandisingService {
  constructor(private readonly products: Repository<Product>, private readonly sales: Repository<Sale>) {}

  async categoryReport(category: string, now = new Date()): Promise<{ total: number; top: TopSeller[] }> {
    const since = new Date(now.getTime() - 30 * 86_400_000);

    const allProducts = await this.products.findAll(); // every column of every product
    const inCategory = allProducts.filter((p) => p.category === category);
    const ids = new Set(inCategory.map((p) => p.id));

    const allSales = await this.sales.findAll(); // every sale ever recorded
    const recent = allSales.filter((s) => ids.has(s.productId) && s.soldAt >= since);

    const revenue = new Map<string, number>();
    for (const s of recent) revenue.set(s.productId, (revenue.get(s.productId) ?? 0) + s.amountCents);

    const top = inCategory
      .map((p) => ({ productId: p.id, name: p.name, revenueCents: revenue.get(p.id) ?? 0 }))
      .sort((a, b) => b.revenueCents - a.revenueCents)
      .slice(0, 10);
    const total = [...revenue.values()].reduce((a, b) => a + b, 0);
    return { total, top };
  }
}
```

为了显示十个名称和一个数字，这段代码读取了每一个产品连同它的描述和规格 Blob，以及自商店开业以来的每一笔销售。有 50,000 个产品和 2,000 万笔销售时，这个请求在数据库和应用程序之间移动了好几 GB 的数据，把它们保存在内存中，然后几乎把它们全部扔掉。`soldAt` 索引和 `category` 索引从未被使用过。

## 重构后的方案

向数据库请求恰好你所需要的结果。使用一个投影只选择所需要的列，把过滤推进 `WHERE` 子句之中，使索引来完成工作，用 `GROUP BY`、`ORDER BY` 和 `LIMIT` 进行聚合和排名，并返回一个为调用方塑造的[数据传输对象](../数据传输对象/)。

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

export class MerchandisingQueries {
  constructor(private readonly db: Db) {}

  async categoryReport(category: string, now = new Date()): Promise<{ total: number; top: TopSeller[] }> {
    const since = new Date(now.getTime() - 30 * 86_400_000);

    const [top, [totals]] = await Promise.all([
      this.db.query<{ product_id: string; name: string; revenue_cents: number }>(
        `SELECT p.id AS product_id, p.name, sum(s.amount_cents)::bigint AS revenue_cents
           FROM sales s
           JOIN products p ON p.id = s.product_id
          WHERE p.category = $1 AND s.sold_at >= $2
          GROUP BY p.id, p.name
          ORDER BY revenue_cents DESC
          LIMIT 10`,
        [category, since],
      ),
      this.db.query<{ total_cents: number | null }>(
        `SELECT sum(s.amount_cents)::bigint AS total_cents
           FROM sales s
           JOIN products p ON p.id = s.product_id
          WHERE p.category = $1 AND s.sold_at >= $2`,
        [category, since],
      ),
    ]);

    return {
      total: Number(totals?.total_cents ?? 0),
      top: top.map((r) => ({ productId: r.product_id, name: r.name, revenueCents: Number(r.revenue_cents) })),
    };
  }
}

// Usage:
// const report = await new MerchandisingQueries(db).categoryReport("kitchen");
// report.top.length <= 10; only id, name, and a sum crossed the network.
```

（PostgreSQL 驱动程序常常把 `bigint` 作为一个字符串返回以避免精度损失，因此需要 `Number(...)` 转换；这里的金额可以安全地放进一个 JavaScript 数字之中。）

现在，两次查询最多返回十一行、每行三列。一个建在 `sales (sold_at, product_id)` 上的索引，或者一个包含 `amount_cents` 的复合索引，让数据库只读取相关的范围。有一个行为上的差异：当一个类别中的畅销产品少于十个时，原来的代码会列出销量为零的产品；而 `JOIN` 版本会省略它们。决定你想要哪一种并对它进行测试，因为像这样的重构常常会改变边界情况。

如果这份报表被频繁地请求，并且能够容忍几分钟的陈旧，就用一个[物化视图](../物化视图/)或一张定时汇总表预先计算它，这样就连聚合也不会在每一个请求中重复进行。

在 API 边界上应用同样的思路：

- **只返回客户端所需要的东西。** 提供字段选择，就像在[部分响应](../部分响应/)、JSON:API 稀疏字段集或 GraphQL 查询中那样，并设定一个狭窄的默认值。
- **始终为集合设定边界。** 使用带有最大页面大小的[分页](../分页/)；永远不要返回一个没有边界的列表。
- **当一种尺寸无法适合所有情况时，使用专门构建的端点。** 一个[服务于前端的后端](../服务于前端的后端/)服务让移动应用得到一种紧凑的形态，而不会迫使管理界面失去字段。
- **延迟加载大字段。** 把大型文本和二进制列排除在默认的投影之外，只在详情视图中获取它们；[延迟加载](../延迟加载/)在这里是合适的，只要它不在一个循环中被使用。

要小心不要矫枉过正。把过滤和聚合推进数据库是正确的；把格式化和繁重的业务处理推进那里，则会把这变成[繁忙数据库](../繁忙数据库/)。而把一个很宽的查询拆分成许多很窄的查询，可能会制造出[频繁 I/O](../频繁-i-o/)。目标是一个大小合适的请求，而不是尽可能小的请求。

要找出多余获取，就把读取的字节数或行数与返回的字节数或行数进行比较。数据库统计（检查的行数与发送的行数）、应用性能监控中的载荷大小，以及每个端点的内存分配剖析，都是很好的起点。在请求路径中标记出 `SELECT *` 和 `findAll()` 的代码评审规则，能尽早地发现许多情况。

## 何时使用

在以下情况下，获取超过一个操作当前所需要的数据是可以接受的：

- **额外的数据很快就会被用到，而之后再获取它的成本更高。** 当用户通常会打开详情时，把一个产品的完整详情连同列表项一起加载，可能比第二次往返更便宜，特别是在高延迟的移动链路上。
- **数据很小并且有界。** 一张只有 40 行的配置表可以被整体加载并缓存在内存中；在代码中过滤它比重复的查询更简单、更快。
- **你在填充一个缓存。** 一个[旁路缓存](../旁路缓存/)或[直读缓存](../直读缓存/)可能会有意地存储整个实体，使许多不同的调用方能够从一份副本中得到服务。
- **离线优先的客户端。** 一个必须在没有连接的情况下工作的现场应用，会在能够连接的时候同步一个完整的工作集。
- **探索性的分析。** 在一个笔记本或一次性脚本中，拉取一个由整行数据组成的样本来查看它们，是了解数据的一种合理方式。

## 何时不使用

- **为用户提供服务的请求路径。** 每一个交互式端点都应当只获取它所返回的东西。
- **大的或不断增长的表。** 任何可能达到几千行的东西都必须在数据库中进行过滤、分页和聚合。
- **带有大型列的宽行。** 文本、JSON 和二进制列永远不应当默认被一起带上。
- **公共 API 和不受信任的客户端。** 返回整个对象有暴露敏感字段以及固化意外契约的风险。
- **计量计费的环境。** 无服务器函数、云数据库和跨区域链路恰恰会为这个反模式所制造的浪费计费。

## 相关模式

- [频繁 I/O](../频繁-i-o/)：太多小请求这一相反的问题；好的设计会同时避免两者。
- [N+1 查询问题](../n-1-查询问题/)：为了修复 N+1 而进行的全面预先加载，是进入多余获取的一条常见途径。
- [繁忙数据库](../繁忙数据库/)：平衡的力量；把基于集合的过滤和聚合推进数据库，但不要推进展示或繁重的处理。
- [分页](../分页/)：为每个请求所返回的条目数量设定边界。
- [部分响应](../部分响应/)：让客户端选择它们所接收的字段。
- [数据传输对象](../数据传输对象/)：为一个特定的调用方塑造结果，而不是暴露整个实体。
- [延迟加载](../延迟加载/)：把昂贵的字段推迟到需要它们的时候。
- [物化视图](../物化视图/)：预先计算聚合的结果，使每一个请求只读取答案。

## 参考文献与延伸阅读

- Microsoft，“Extraneous Fetching antipattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/extraneous-fetching/>
- Microsoft，“Performance antipatterns for cloud applications”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Markus Winand，*SQL Performance Explained*，自出版，2012 年。涵盖了索引、仅索引扫描，以及为什么选择更少的列和行很重要。<https://sql-performance-explained.com/>
- Bill Karwin，*SQL Antipatterns, Volume 1: Avoiding the Pitfalls of Database Programming*，Pragmatic Bookshelf，2022 年。包括对隐式列以及 `SELECT *` 的问题的讨论。<https://pragprog.com/titles/bksap1/sql-antipatterns-volume-1/>
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。数据传输对象和延迟加载。<https://martinfowler.com/eaaCatalog/dataTransferObject.html>
- JSON:API 规范，“Sparse Fieldsets”。<https://jsonapi.org/format/#fetching-sparse-fieldsets>
- GraphQL Foundation，“Learn GraphQL”。<https://graphql.org/learn/>
- Microsoft，“Web API design best practices”，Azure Architecture Center，关于过滤、分页和部分响应。<https://learn.microsoft.com/en-us/azure/architecture/best-practices/api-design>
