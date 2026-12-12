---
title: 繁忙数据库
slug: 繁忙数据库
category: anti-patterns
kind: anti-pattern
summary: 诸如格式化、字符串构建和业务规则之类的应用程序处理工作被推进了数据库服务器，而它成为了瓶颈，因为它是系统中最难扩展的部分。
aliases:
  - 繁忙数据库
  - 数据库中的逻辑
  - 过载的数据库
  - Logic in the database
  - Overloaded database
tags:
  - performance
  - databases
  - scalability
  - cloud
related:
  - 多余获取
  - n-1-查询问题
  - 频繁-i-o
  - 繁忙前端
  - 物化视图
  - 命令查询职责分离
  - 旁路缓存
  - 服务层
---
# 繁忙数据库

## 概要

繁忙数据库是这样一种数据库：它把很大一部分 CPU、内存和 I/O 花在了并非数据访问的工作上：格式化输出，构建文档，在存储过程中运行复杂的业务规则，或者计算应用程序本可以廉价地计算出来的值。数据库通常是系统中最昂贵、弹性最小的组件，是一种你只能纵向扩展而不能横向扩展的共享资源。把应用程序的工作加到它身上，意味着每一位用户都要在那个无法轻易增长的地方等待。

## 别名

这个名称和权威的描述来自 Azure Architecture Center 中 Microsoft 关于云应用程序的性能反模式。人们也称之为“数据库中的逻辑”或“把数据库当作应用服务器”。它与好好地使用一个数据库并不是一回事：过滤、连接、排序和聚合正是数据库的用途。这个反模式关乎的是那些没有理由紧挨着数据的处理工作。

## 症状

- **数据量不大，数据库 CPU 却很高。** 数据库服务器的 CPU 处于 80% 到 100%，而表很小，查询触及的行也很少。
- **返回很少数据的昂贵查询。** 按 CPU 时间排名靠前的查询是那些构建字符串、渲染 XML 或 JSON 文档、对每一行调用用户自定义函数，或者运行过程式循环的查询。
- **应用服务器大多处于空闲状态。** Web 和 API 实例在等待数据库，而它们自己的 CPU 却没有被充分利用。添加更多的应用实例并不能提高吞吐量，甚至可能让它变得更糟。
- **停滞不前的吞吐量。** 每秒请求数早在达到网络或应用程序的极限之前就停止了增长，而延迟随着并发量急剧上升。
- **带有展示方面知识的存储过程。** 存储过程产生 HTML 片段、本地化的货币字符串、CSV 文件或电子邮件正文。
- **数据库层被反复地纵向扩展。** 团队已经不止一次迁移到更大的实例上，而每一次升级只能换来几个月的时间。
- **托管数据库上的节流或 DTU（数据库事务单位）限制。** 云数据库在高峰期报告资源限制错误或被节流的请求。

## 成因

- **“让逻辑靠近数据”被应用得过于宽泛。** 存储过程曾经因为性能和安全的原因而受到鼓励，而这条建议有时被延伸到涵盖所有的逻辑，包括展示。
- **以错误的方式减少往返。** 为了避免[频繁 I/O](../频繁-i-o/)或[N+1 查询问题](../n-1-查询问题/)，团队把一整个工作流程移进了一个存储过程之中，包括那些并不需要数据的部分。
- **以数据库为中心的团队和技能。** 当最了解系统的人是数据库开发者时，逻辑就会在他们能够高效工作的地方不断累积。
- **方便的内置函数。** `FOR XML`、`FOR JSON`、`json_build_object`、`to_char`、`string_agg` 以及正则表达式函数，让在 SQL 中进行格式化变得很容易编写，于是它不断扩散。
- **用于副作用的触发器。** 以触发器的形式实现的审计、反规范化和通知逻辑，在每一个写事务之中运行。
- **在事务数据库上做报表。** 扫描大范围数据的分析查询，与对延迟敏感的订单录入共享同一台服务器。

## 后果

- **一个单一的扩展瓶颈。** 应用层通过[自动扩缩容](../自动扩缩容/)进行横向扩展。关系型数据库通常进行纵向扩展，而迁移到一台更大的机器有一个上限，其价格的增长也比容量更快。
- **所有人都要争夺资源。** 花在格式化一份报表上的 CPU，就是结账查询无法使用的 CPU。在漫长的存储过程中持有的锁会阻塞其他的写入者。
- **更高的成本。** 数据库的计算和许可证通常是整个技术栈中每个核心最昂贵的。
- **更难的测试和部署。** 存储过程中的逻辑使用与应用程序不同的工具进行版本控制、测试和部署，而回滚它很别扭。
- **更弱的可观测性。** 应用性能监控看到的是一个缓慢的查询，而不是一个 600 行的存储过程中哪一步是慢的。
- **[供应商锁定](../供应商锁定/)。** 过程式 SQL 方言（T-SQL、PL/pgSQL、PL/SQL）各不相同，所以用它们编写的逻辑会把应用程序绑定到一个引擎上。

## 示例

一个开票服务把一位顾客的发票显示为一个格式化的列表。有人“为了节省一次往返”把格式化移进了 SQL 之中，于是数据库为每一个请求构建显示字符串、本地化货币，并组装一个 JSON 文档。

```typescript
interface Db {
  query<T>(sql: string, params?: unknown[]): Promise<T[]>;
}

export class InvoiceListService {
  constructor(private readonly db: Db) {}

  // Returns a ready-to-send JSON document built entirely by PostgreSQL.
  async listForCustomer(customerId: string, locale: string): Promise<unknown> {
    const [row] = await this.db.query<{ doc: unknown }>(
      `SELECT json_build_object(
          'customer', initcap(c.name),
          'invoices', coalesce(json_agg(json_build_object(
              'number', 'INV-' || lpad(i.number::text, 8, '0'),
              'issued', to_char(i.issued_at, 'FMMonth DD, YYYY'),
              'total',  format_money(i.total_cents, i.currency, $2),
              'status', CASE WHEN i.paid_at IS NOT NULL THEN 'Paid'
                             WHEN i.due_at < now() THEN 'Overdue (' || (now()::date - i.due_at::date) || ' days)'
                             ELSE 'Due ' || to_char(i.due_at, 'Mon DD') END,
              'lines',  (SELECT string_agg(l.description || ' x' || l.quantity, '; ' ORDER BY l.position)
                           FROM invoice_lines l WHERE l.invoice_id = i.id)
            ) ORDER BY i.issued_at DESC), '[]'::json)
        ) AS doc
         FROM customers c
         LEFT JOIN invoices i ON i.customer_id = c.id
        WHERE c.id = $1
        GROUP BY c.id, c.name`,
      [customerId, locale],
    );
    return row?.doc ?? null;
  }
}
// format_money is a PL/pgSQL function with a locale lookup table and per-row string work.
```

这个查询是正确的，并且只需要一次往返，这就是它看起来像是一次改进的原因。但每一行发票都要运行一个 PL/pgSQL 函数、好几次字符串转换，以及一个带有 `string_agg` 的相关子查询，而数据库在内存中组装整个 JSON 文档。在负载之下，数据库的 CPU 不断攀升，而它前面的 Node.js 实例却处于空闲状态。修改一种日期格式需要一次数据库迁移，而支持一个新的区域设置意味着要编辑一张只有数据库团队才理解的查找表。

## 重构后的方案

让数据库做它擅长的事情（选择、连接、过滤、聚合、排序），并返回紧凑的、带类型的行。在应用层进行格式化、本地化和文档组装，而应用层是你可以廉价地横向扩展的。Azure 的指南说得很简单：把处理工作从数据库服务器移到其他的应用层，但把数据库为之优化过的那些操作保留在数据库之中。

```typescript
interface InvoiceRow {
  id: string;
  number: number;
  issued_at: Date;
  due_at: Date;
  paid_at: Date | null;
  total_cents: number;
  currency: string;
}
interface LineRow { invoice_id: string; description: string; quantity: number }

export interface InvoiceView {
  number: string;
  issued: string;
  total: string;
  status: string;
  lines: string;
}

export class InvoiceQueries {
  constructor(private readonly db: Db) {}

  async invoicesFor(customerId: string, limit = 50): Promise<{ name: string; invoices: InvoiceRow[]; lines: LineRow[] }> {
    const [customer] = await this.db.query<{ name: string }>("SELECT name FROM customers WHERE id = $1", [customerId]);
    if (!customer) throw new Error(`Unknown customer ${customerId}`);
    const invoices = await this.db.query<InvoiceRow>(
      `SELECT id, number, issued_at, due_at, paid_at, total_cents, currency
         FROM invoices WHERE customer_id = $1
        ORDER BY issued_at DESC LIMIT $2`,
      [customerId, limit],
    );
    const lines = invoices.length === 0 ? [] : await this.db.query<LineRow>(
      `SELECT invoice_id, description, quantity FROM invoice_lines
        WHERE invoice_id = ANY($1) ORDER BY invoice_id, position`,
      [invoices.map((i) => i.id)],
    );
    return { name: customer.name, invoices, lines };
  }
}

// Pure formatting, runs on horizontally scaled application instances.
export function toInvoiceViews(invoices: InvoiceRow[], lines: LineRow[], locale: string, now = new Date()): InvoiceView[] {
  const linesByInvoice = Map.groupBy(lines, (l) => l.invoice_id);
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "long" });
  const shortDate = new Intl.DateTimeFormat(locale, { month: "short", day: "numeric" });
  const msPerDay = 86_400_000;

  return invoices.map((inv) => {
    const money = new Intl.NumberFormat(locale, { style: "currency", currency: inv.currency });
    const overdueDays = Math.floor((now.getTime() - inv.due_at.getTime()) / msPerDay);
    const status = inv.paid_at ? "Paid"
      : overdueDays > 0 ? `Overdue (${overdueDays} days)`
      : `Due ${shortDate.format(inv.due_at)}`;
    return {
      number: `INV-${String(inv.number).padStart(8, "0")}`,
      issued: date.format(inv.issued_at),
      total: money.format(inv.total_cents / 100),
      status,
      lines: (linesByInvoice.get(inv.id) ?? []).map((l) => `${l.description} x${l.quantity}`).join("; "),
    };
  });
}

// Usage in a request handler:
// const { name, invoices, lines } = await new InvoiceQueries(db).invoicesFor(customerId);
// res.json({ customer: name, invoices: toInvoiceViews(invoices, lines, req.locale) });
```

（`Map.groupBy` 是 ES2024 的特性；在较旧的运行时上，用一个循环来构建这个映射。）

现在，数据库运行三次返回窄行的、有索引的查找；它从不解析一个区域设置，也从不构建一个字符串。格式化是一个纯函数，你可以用固定的日期对它进行单元测试，而添加一个区域设置是一次代码修改，而不是一次迁移。查询次数仍然很少，并且是常数，所以你并没有用一个反模式去换取[频繁 I/O](../频繁-i-o/)。

除了移走格式化之外，还要看看其他常见的负载来源：

- **报表和仪表盘：** 从一个只读副本、一个[物化视图](../物化视图/)或一个独立的读模型中提供它们，就像在[命令查询职责分离](../命令查询职责分离/)中那样。
- **热门的、很少变化的读取：** 在前面放一个[旁路缓存](../旁路缓存/)层，使重复的读取永远不会到达数据库。
- **基于触发器的副作用：** 用应用程序事件或[变更数据捕获](../变更数据捕获/)取代它们，使写事务保持简短。
- **存储过程中的业务规则：** 把它们移到一个[服务层](../服务层/)或领域模型之中，在那里它们可以与其余的代码一起被测试。

在修改之前和之后都进行测量。使用数据库自己的工具（PostgreSQL 中的 `EXPLAIN ANALYZE`，SQL Server 中的 Query Store）来找出总 CPU 最高的查询，而不仅仅是单次执行最慢的查询，并用真实的并发量进行负载测试。

## 何时使用

在某些情况下，把处理工作保留在数据库之中是正确的选择：

- **能减少数据量的基于集合的工作。** 在 SQL 中进行过滤、连接、分组和聚合，比把行发送给应用程序更便宜。把一个 `SUM` 移出数据库是[多余获取](../多余获取/)反模式，而不是这个反模式的解药。
- **数据完整性规则。** 约束、外键和唯一性检查属于数据库，因为只有它才能在所有的写入者之间强制执行它们。
- **批量数据操作。** 触及数百万行的大型 `UPDATE ... FROM` 或 `INSERT ... SELECT` 语句，就地执行要比通过应用程序一行一行地执行快得多。
- **低的、可预测的负载。** 一个只有几十位用户、运行在一个过大的数据库上的内部工具，永远不会碰到瓶颈；如果团队精通存储过程，把逻辑合并到存储过程之中也许是可以接受的。
- **安全边界。** 有些组织出于审计和最小权限的原因，只向应用程序暴露存储过程。让那些存储过程保持单薄。

## 何时不使用

- **格式化和展示。** 日期、货币、本地化、HTML 和文档组装属于应用程序或客户端。
- **CPU 密集型的计算。** 定价引擎、评分模型、文本处理和密码学在无状态的应用实例上扩展得更好。
- **经常变化的逻辑。** 每个迭代都会变化的业务规则需要应用程序的测试和部署流水线。
- **高并发的联机事务处理（OLTP）系统。** 每个请求的每一毫秒数据库 CPU，都会在弹性最小的那一层上被高峰流量成倍放大。
- **多租户的共享数据库。** 一个租户繁重的存储过程会让所有人的性能下降，这就是[吵闹的邻居](../吵闹的邻居/)问题。

## 相关模式

- [多余获取](../多余获取/)：相反的错误；把原始数据拉到应用程序中进行过滤或聚合。在修复繁忙数据库时，不要导致这个问题。
- [繁忙前端](../繁忙前端/)：往上一层的同样问题，当 Web 层在请求线程上做繁重的工作时。
- [频繁 I/O](../频繁-i-o/)和[N+1 查询问题](../n-1-查询问题/)：团队有时试图通过把一切都移进一个存储过程来解决的往返问题。
- [物化视图](../物化视图/)：预先计算昂贵的查询结果，使它们不会在每一个请求中被重新计算。
- [命令查询职责分离](../命令查询职责分离/)：把读工作负载与写数据库分离开来。
- [旁路缓存](../旁路缓存/)：减少针对数据库的重复读取。
- [服务层](../服务层/)：存储过程之外的业务操作的家。

## 参考文献与延伸阅读

- Microsoft，“Busy Database antipattern”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/busy-database/>
- Microsoft，“Performance antipatterns for cloud applications”，Azure Architecture Center。<https://learn.microsoft.com/en-us/azure/architecture/antipatterns/>
- Martin Kleppmann，*Designing Data-Intensive Applications*，O'Reilly Media，2017 年。关于扩展数据库、复制以及分离读工作负载的背景知识。
- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。讨论了领域逻辑应当住在哪里，包括存储过程的权衡。<https://martinfowler.com/books/eaa.html>
- Baron Schwartz、Peter Zaitsev 和 Vadim Tkachenko，*High Performance MySQL*，第 3 版，O'Reilly Media，2012 年。关于查询成本、性能剖析和服务器负载的实用指导。
- PostgreSQL 文档，“Using EXPLAIN”。<https://www.postgresql.org/docs/current/using-explain.html>
- Michael T. Nygard，*Release It! Design and Deploy Production-Ready Software*，第 2 版，Pragmatic Bookshelf，2018 年。涵盖了生产系统中的稳定性反模式、扩展效应和容量。<https://pragprog.com/titles/mnee2/release-it-second-edition/>
- Wikipedia，“Stored procedure”。<https://en.wikipedia.org/wiki/Stored_procedure>
