---
title: 参数化查询
slug: 参数化查询
category: security
kind: pattern
summary: 把 SQL 语句和它的数据分别发送给数据库，在语句中使用占位符，使用户提供的值永远不会被当作 SQL 解析。
aliases:
  - 预编译语句
  - 绑定变量
  - 查询参数化
  - Prepared Statement
  - Bind Variables
  - Query Parameterization
tags:
  - sql-injection
  - injection
  - owasp
  - databases
related:
  - 输入验证
  - 输出编码
  - 查询对象
  - 仓储
  - 纵深防御
  - 最小权限原则
  - 默认安全
---
# 参数化查询

## 概要

一个参数化查询在代码中让一条 SQL 语句的形状保持固定，并把用户提供的值作为单独的参数传递给数据库，在语句中用诸如 `$1` 或 `?` 之类的占位符标记它们。数据库先解析语句，之后再绑定值，所以一个值永远只能是一个值。它是对抗 [SQL 注入](https://en.wikipedia.org/wiki/SQL_injection)的标准的、可靠的防御。

## 别名

预编译语句（prepared statement，严格地说，是一条数据库解析一次并执行多次的语句；大多数预编译语句 API 都是参数化的）、绑定变量（bind variables，Oracle 的术语）、查询参数化（query parameterization）。

## 意图

在数据库访问中分离代码与数据，使任何输入，无论被如何精心构造，都无法改变一个查询所做的事情。

## 问题

设想一个商店后台的订单历史界面。客服人员按客户电子邮件进行搜索，按状态进行过滤，并按日期或总额进行排序。第一个实现通过拼接来构建 SQL：

```typescript
const sql = "SELECT id, email, status, total_cents FROM orders WHERE email = '" + email +
  "' AND status = '" + status + "' ORDER BY " + sortColumn;
```

它在演示中能正常工作。然后一位名叫 O'Brien 的客户看不到自己的订单，因为撇号结束了字符串字面量，查询失败了。一位好奇的用户在电子邮件框中输入 `' OR '1'='1`，看到了系统中的每一个订单。另一个人尝试 `'; UPDATE orders SET status = 'refunded' --`，而它是否会运行，只取决于驱动程序是否允许每次调用执行多条语句。一个带有 `sortColumn=(SELECT password_hash FROM staff LIMIT 1)` 的请求通过错误消息探查数据库。

团队尝试用 `replace(/'/g, "''")` 转义引号。这修复了 O'Brien 的问题，却在某些数据库配置和多字节字符集中对反斜杠技巧失效，对不涉及引号的数值字段失效，对 `ORDER BY` 子句也失效，转义对后者完全无能为力。每一个新的查询都是又一次忘记的机会。

## 背景与制约因素

- **SQL 是一门语言，而拼接是在构建程序。** 任何被拼接进文本中的值都会成为数据库所编译的程序的一部分。
- **转义依赖于上下文并且是脆弱的。** 它取决于数据库、它的字符集、诸如 standard-conforming strings 之类的服务器设置，以及值是位于一个字符串、一个数字还是一个标识符中。
- **查询常常是动态的。** 搜索界面有条件地添加过滤器，并让用户选择排序方式，这诱使开发者回到字符串构建的老路上。
- **有些部分无法成为参数。** 表名、列名、排序方向和 SQL 关键字是结构，而不是数据，没有任何占位符可以代替它们。
- **性能和正确性也很重要。** 数据库可以缓存一条参数化语句的[查询计划](https://en.wikipedia.org/wiki/Query_plan)，而有类型的参数避免了日期和小数的转换缺陷。

## 解决方案

在值应该出现的地方用占位符编写 SQL 语句，并把值作为一个单独的数组交给驱动程序。驱动程序把语句文本和参数分别发送给数据库（例如，在 PostgreSQL 的扩展查询协议中，作为不同的解析和绑定步骤），或者，在某些客户端库中，针对确切的服务器用正确的转义替换它们。无论哪种方式，数据库都会在看到值之前就解析语句。

对于查询中无法成为参数的部分，在代码中把用户的选择映射到一个固定的 SQL 片段允许列表上。用户选择一个键，例如 `"newest"`；你的代码把它翻译为 `created_at DESC`。用户文本永远不会到达 SQL 字符串。

参与者有：

- **语句模板**：带有占位符的 SQL 文本，由开发者编写，在构建时就已固定，或者只由代码中的片段组装而成。
- **参数**：值，按位置或名称绑定，由驱动程序确定类型。
- **驱动程序**：分别传输语句和参数，或者安全地替换它们。
- **数据库**：解析并规划语句，然后用绑定的值执行它。
- **标识符允许列表**：把用户的选择映射到已知的列名、排序方向和其他结构性片段上。

参数化查询不同于[输出编码](../输出编码/)：编码让数据可以安全地嵌入到一个单一的字符串中，而参数化则通过使用一个单独的通道完全避免了嵌入。它也不同于[输入验证](../输入验证/)，后者是一个有用的额外层，但不能成为主要的防御，因为诸如 O'Brien 之类的合法数据包含 SQL 元字符。而且它比[查询对象](../查询对象/)或[仓储](../仓储/)更底层：那些模式组织查询，而它们的实现应当在底层进行参数化。

## 结构

```mermaid
sequenceDiagram
    participant App as Order search
    participant Driver as Database driver
    participant DB as PostgreSQL
    App->>Driver: text "... WHERE email = $1 AND status = ANY($2)", values [email, statuses]
    Driver->>DB: Parse (statement text only)
    DB-->>Driver: statement parsed
    Driver->>DB: Bind ($1, $2 as typed values)
    Driver->>DB: Execute
    DB-->>App: rows
```

语句在任何用户数据之前穿过线路。等到值到达时，数据库已经决定了语句的哪些部分是关键字、标识符和运算符，所以一个值之内的引号或分号只是一个字符串中的一个字符。在客户端替换值的驱动程序把这些步骤压缩成一条消息，但在你的代码中分离仍然成立。

## 示例

这个示例使用一个最小的数据库接口，其形状类似于流行的 node-postgres 客户端（带有 `$1`、`$2` 占位符的 `query(text, values)`）。一个小的构建器在过滤器是可选的时候保持占位符编号的正确，而这正是手写的参数化通常会出问题的地方。

```typescript
interface Db {
  query<Row>(text: string, values: readonly unknown[]): Promise<{ rows: Row[] }>;
}

class SqlBuilder {
  private readonly parts: string[] = [];
  private readonly values: unknown[] = [];

  // Appends a fragment written in code; each "?" becomes the next $n placeholder.
  add(fragment: string, ...params: unknown[]): this {
    let i = 0;
    const text = fragment.replace(/\?/g, () => {
      if (i >= params.length) throw new Error(`Too few parameters for: ${fragment}`);
      this.values.push(params[i++]);
      return `$${this.values.length}`;
    });
    if (i !== params.length) throw new Error(`Too many parameters for: ${fragment}`);
    this.parts.push(text);
    return this;
  }

  build(): { text: string; values: readonly unknown[] } {
    return { text: this.parts.join(" "), values: [...this.values] };
  }
}

// Escape LIKE wildcards so a user's "%" matches a literal percent sign.
const likeContains = (term: string) => `%${term.replace(/[\\%_]/g, (c) => "\\" + c)}%`;

const SORTS = {
  newest: "created_at DESC, id DESC",
  oldest: "created_at ASC, id ASC",
  largest: "total_cents DESC, id DESC",
} as const;

type OrderStatus = "pending" | "paid" | "shipped" | "refunded";

interface OrderSearch {
  email?: string;
  statuses?: OrderStatus[];
  noteContains?: string;
  placedAfter?: Date;
  sort: keyof typeof SORTS;
  limit: number;
}

interface OrderRow { id: string; email: string; status: OrderStatus; total_cents: number; created_at: Date }

export async function searchOrders(db: Db, s: OrderSearch): Promise<OrderRow[]> {
  const q = new SqlBuilder().add("SELECT id, email, status, total_cents, created_at FROM orders WHERE true");

  if (s.email) q.add("AND lower(email) = lower(?)", s.email);
  if (s.statuses?.length) q.add("AND status = ANY(?::text[])", s.statuses);
  if (s.noteContains) q.add("AND internal_note LIKE ? ESCAPE '\\'", likeContains(s.noteContains));
  if (s.placedAfter) q.add("AND created_at >= ?", s.placedAfter);

  q.add(`ORDER BY ${SORTS[s.sort]}`); // structure from an allowlist, never from the request
  q.add("LIMIT ?", Math.min(Math.max(1, Math.trunc(s.limit)), 200));

  const { text, values } = q.build();
  const { rows } = await db.query<OrderRow>(text, values);
  return rows;
}
```

HTTP 处理器验证请求的形状，然后调用搜索。注意，问题中的恶意电子邮件被原封不动地传递了过去：它只是不匹配任何行而已。

```typescript
declare const db: Db;

function parseSort(raw: string | null): keyof typeof SORTS {
  return raw !== null && Object.hasOwn(SORTS, raw) ? (raw as keyof typeof SORTS) : "newest";
}

async function handleOrderSearch(params: URLSearchParams): Promise<OrderRow[]> {
  return searchOrders(db, {
    email: params.get("email") ?? undefined,           // "' OR '1'='1" is just an odd email address
    statuses: params.getAll("status").filter((s): s is OrderStatus =>
      ["pending", "paid", "shipped", "refunded"].includes(s)),
    noteContains: params.get("note") ?? undefined,
    sort: parseSort(params.get("sort")),               // "(SELECT ...)" falls back to "newest"
    limit: Number(params.get("limit") ?? 50) || 50,
  });
}

// Produces:
// text:   SELECT ... WHERE true AND lower(email) = lower($1) AND status = ANY($2::text[])
//         ORDER BY created_at DESC, id DESC LIMIT $3
// values: ["' OR '1'='1", ["paid", "shipped"], 50]
```

有两个细节很容易被忽略。`= ANY($2)` 把一整个数组作为一个参数传递，这避免了手工构建 `IN ($2, $3, $4, ...)`。而 `LIKE` 模式需要它们自己对 `%` 和 `_` 的转义，因为参数化保护的是 SQL 语法，而不是值之内的模式语言。那里的一个通配符不是注入，但它可能会返回令人意外的结果，或者让一次搜索变得代价高昂。

## 何时使用

- 每当一个查询包含一个不是来自你代码中常量的值时：请求数据、文件内容、消息，以及从你自己数据库中读取的值。
- 在内部构建动态 SQL 的存储过程中；使用数据库的参数化执行（例如 PL/pgSQL 中的 `EXECUTE ... USING`，或者 SQL Server 中带参数的 `sp_executesql`）。
- 与查询构建器和对象关系映射器（ORM）一起使用，它们的常规 API 会进行参数化，尤其是当你转入它们的原始 SQL 逃生舱口时。
- 对于其他提供参数的查询语言：Cypher、SPARQL、带有过滤器构建器的 LDAP 库，以及带有模板化查询的搜索引擎。

## 何时不使用

- 对于标识符和关键字：表名、列名、排序方向，以及在某些数据库中的 `LIMIT`，都不能是占位符。使用一个允许列表映射，或者对来自你自己配置的名称使用驱动程序的标识符引用函数。
- 当数据库或驱动程序不支持某种语句类型的参数时（例如某些 DDL 命令）。避免在这类语句中使用用户输入，或者根据一个严格的允许列表验证它。
- 作为跳过[输入验证](../输入验证/)的理由。参数化阻止了注入；它并不能阻止一个负数的数量或者一个 10 MB 的字符串。
- 作为对输出的保护。通过参数安全地存储的数据，仍然可能把一个脚本带进一个 HTML 页面中；在渲染时对它进行编码。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 从构造上就消除了每一个参数化值的 SQL 注入 | 不涵盖标识符、关键字或动态结构 |
| 正确地处理引号、Unicode、日期和二进制数据 | 动态查询需要一个构建器来保持占位符编号的正确 |
| 为被反复执行的语句启用计划缓存 | 服务器端的预编译语句可能会与事务模式下的连接池产生不良的相互作用 |
| 易于审计：SQL 文本是静态的并且可以被 grep | 对于有偏斜的数据，通用的缓存计划可能比定制计划更慢 |
| 得到每一个主流驱动程序和 ORM 的支持 | 如果被误用，ORM 中的原始 SQL 逃生舱口会重新引入风险 |

核心矛盾在于动态查询与固定结构之间。用户想要灵活的搜索，而灵活性会把人拉向在运行时构建 SQL 字符串。把灵活性保留在片段的选择上，所有片段都写在代码中，并把每一个用户提供的值都保留在参数列表中。当一个需求似乎要求把用户文本放进 SQL 结构中时，那个需求需要的是一个允许列表，而不是一个转义函数。

## 实现要点

- **禁止把字符串拼接进 SQL。** 静态分析规则和代码审查清单可以标记出被传递给查询函数的模板字面量或 `+`。在 TypeScript 中，一个把每一次插值都变成一个参数的标签模板（postgres.js 和 Slonik 所使用的风格）让安全的形式成为容易的形式。
- **了解你的驱动程序的模式。** 有些驱动程序在客户端用转义替换参数（例如 mysql2 的 `query`），而另一些使用服务器端绑定（mysql2 的 `execute`、node-postgres）。只要使用得当，两者都是安全的；客户端替换依赖于驱动程序知道连接的字符集。
- **留意 ORM 的逃生舱口。** Prisma 的 `$queryRaw` 标签模板会进行参数化；`$queryRawUnsafe` 则不会。Sequelize 和 TypeORM 也有类似的成对 API。让不安全的形式保持罕见，并经过审查。
- **二阶注入仍然是注入。** 一个从你自己的表中读取、然后被拼接进另一个查询的值，和一个从请求中读取的值一样危险。
- **与最小权限搭配使用。** 只给应用程序的数据库账户它所需要的权限，使一处遗漏的地方无法删除表；参见[最小权限原则](../最小权限原则/)。
- **用恶意的值进行测试。** 在你的测试夹具中包含 O'Brien、引号、分号、注释标记和通配符字符。

## 已知应用

- JDBC 的 `PreparedStatement`、ADO.NET 的 `SqlParameter`、Python 的 DB-API 占位符以及 PHP 的 PDO 预编译语句，是它们各自平台上的标准数据库接口。
- node-postgres 接受带有编号占位符的 `query(text, values)`；postgres.js 和 Slonik 使用把插值变成参数的标签模板。
- PostgreSQL 的扩展查询协议在线路层面上分离了 Parse、Bind 和 Execute 消息。
- 诸如 Hibernate、Entity Framework Core、Django 的 ORM 和 ActiveRecord 之类的 ORM 会对它们生成的查询进行参数化。

## 相关模式

- [输入验证](../输入验证/)：拒绝无意义数据的第二层；永远不是参数的替代品。
- [输出编码](../输出编码/)：针对 HTML 和其他不存在单独数据通道的单一字符串输出的同一个目标。
- [查询对象](../查询对象/)：一种构建查询的更高层次的方式；它的 SQL 生成应当在底层进行参数化。
- [仓储](../仓储/)：把查询隐藏在一个类似集合的接口之后，这让参数化的 SQL 保持在一个地方。
- [最小权限原则](../最小权限原则/)：在一次注入漏网时限制损害。
- [纵深防御](../纵深防御/)：参数、验证、最小权限和监控相结合。
- [默认安全](../默认安全/)：最简单的 API 就是参数化 API 的库。

## 参考文献与延伸阅读

- OWASP Cheat Sheet Series，“SQL Injection Prevention Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html>
- OWASP Cheat Sheet Series，“Query Parameterization Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/Query_Parameterization_Cheat_Sheet.html>
- OWASP，“A03:2021 Injection”，OWASP Top 10。<https://owasp.org/Top10/A03_2021-Injection/>
- MITRE，“CWE-89: Improper Neutralization of Special Elements used in an SQL Command ('SQL Injection')”。<https://cwe.mitre.org/data/definitions/89.html>
- node-postgres 文档，“Queries”。<https://node-postgres.com/features/queries>
- Justin Clarke 等，*SQL Injection Attacks and Defense*，第 2 版，Syngress，2012 年。
- Bobby Tables，“A guide to preventing SQL injection”。<https://bobby-tables.com/>
- Wikipedia，“Prepared statement”。<https://en.wikipedia.org/wiki/Prepared_statement>
- Wikipedia，“SQL injection”。<https://en.wikipedia.org/wiki/SQL_injection>
