---
title: 表数据入口
slug: 表数据入口
category: enterprise-application
kind: pattern
summary: 每一张数据库表对应一个对象，它持有该表的所有 SQL，提供接收并返回普通数据的查找、插入、更新和删除方法。
aliases:
  - 数据访问对象
  - DAO
  - Data Access Object
tags:
  - poeaa
  - data-source
  - persistence
  - sql
related:
  - 行数据入口
  - 活动记录
  - 数据映射器
  - 仓储
  - 网关
  - 表模块
  - 事务脚本
  - 记录集
---
# 表数据入口

## 概要

表数据入口是一个知道如何与一张数据库表交谈的单一对象。它把该表的每一条 SQL 语句都藏在诸如 `findById`、`findByCustomer`、`insert` 和 `updateStatus` 之类的方法之后，并以普通数据作为输入和输出。每一张表一个入口实例，而不是每一行一个，并且它不包含任何业务逻辑。应用程序的其余部分永远不会直接为这张表编写 SQL。

## 别名

数据访问对象（DAO），来自 Core J2EE 模式目录，是一个近亲，并且在实践中常常指的就是同一样东西。参见 Wikipedia 上的[数据访问对象](https://en.wikipedia.org/wiki/Data_access_object)。

## 意图

通过给每一张表一个封装了对它的所有访问的入口，把 SQL 与应用逻辑分离开来，使查询只被编写一次，可以在一个地方进行审查和调优，并且可以在测试中被一个伪造实现替换。

## 问题

你接手了一个以[事务脚本](../事务脚本/)形式编写的发货服务。每一个脚本都构建它自己的 SQL：一个脚本按订单查询发货记录，另一个按承运商和状态查询，第三个更新追踪单号，而管理屏幕有它自己的、列略有不同的查询。上个月，`carrier_ref` 列被重命名为 `tracking_number`，而八个查询中有三个在生产环境中出了问题，因为没有人找到它们。

还有其他的问题。有一个脚本通过字符串拼接来构建一个 `WHERE` 子句，这为 [SQL 注入](https://en.wikipedia.org/wiki/SQL_injection)敞开了大门。数据库管理员想要增加一个索引，并询问哪些查询触及了 `shipments` 表；如果不进行一次全文搜索，没有人能回答。而针对这些脚本的单元测试需要一个真实的数据库，因为 SQL 被编织进了逻辑之中。

你希望每一张表的 SQL 都在一个地方，藏在一个脚本可以调用的接口之后，而又不必投入一个完整的对象关系映射层。

## 背景与制约因素

- **SQL 是一门不同的语言。** 把它混进业务代码会让两者都更难阅读和审查。
- **查询应当是可以找到的。** 模式变更、索引调优和安全审查都需要看到触及一张表的每一条语句。
- **逻辑不应当关心存储。** 脚本和模块想要的是“这家承运商的未结发货记录”，而不是一个 `SELECT` 字符串。
- **简单性很重要。** 对于一个围绕过程或记录集组织的代码库来说，一个完整的映射层太沉重了。
- **测试需要接缝。** 用一个内存中的伪造实现来替换数据访问应当很容易。
- **表不是对象。** 入口映射的是表的形态；它不试图为行为建模。

## 解决方案

为每一张表（或视图，或存储过程集）创建一个类。为应用程序针对该表所需要的每一个查询和命令都给它一个方法。每一个方法都接收简单的参数（ID、筛选值、普通数据对象），并返回普通的数据：一个数据行对象数组、单独一行、一个[记录集](../记录集/)或者一个受影响的行数。所有的 SQL、参数绑定以及从列到字段的转换都住在入口内部。除了它的连接之外，入口是无状态的，所以一个实例就可以服务于整个应用程序。

参与者有：

- **表数据入口**：`ShipmentGateway`，带有 `findById`、`findOpenByCarrier`、`insert`、`markDelivered` 等方法。
- **行类型**：一个查询所返回内容的普通数据结构。它没有行为。
- **连接或事务**：被传入或注入，使调用者可以控制事务边界。
- **调用者**：事务脚本、[表模块](../表模块/)类或者一个[服务层](../服务层/)。

它与本目录中邻居们的区别：

- 一个[行数据入口](../行数据入口/)是每一行一个对象，查找方法放在一个单独的类上；表数据入口是每一张表一个对象，并返回普通数据。
- [活动记录](../活动记录/)把 SQL 和业务逻辑放在同一个按行的对象上；表数据入口则完全没有业务逻辑。
- 一个[数据映射器](../数据映射器/)在丰富的领域对象与数据表之间移动数据，并让两者对彼此一无所知；表数据入口对领域对象一无所知。
- 一个[仓储](../仓储/)呈现的是一个由领域聚合构成的集合；表数据入口呈现的是一张表。
- [网关](../网关/)是包裹任何外部资源的一般性模式；这是专门针对一张数据库表的版本。

## 结构

```mermaid
classDiagram
    class ShipmentGateway {
      +findById(id) ShipmentRow
      +findOpenByCarrier(carrier) ShipmentRow[]
      +insert(row) void
      +markDelivered(id, at) number
    }
    class ShipmentRow {
      id
      orderId
      carrier
      trackingNumber
      status
    }
    class DispatchScript
    class TrackingScript
    DispatchScript --> ShipmentGateway
    TrackingScript --> ShipmentGateway
    ShipmentGateway ..> ShipmentRow : returns
    ShipmentGateway --> Database
```

脚本调用入口的方法，并收到 `ShipmentRow` 值。入口是唯一知道表名和列名的类。当模式变化时，你只需修改一个类及其测试。

## 示例

```typescript
// Minimal SQL client; pg, mysql2, or a query builder would provide the real one.
export interface SqlClient {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}

export type ShipmentStatus = "pending" | "in_transit" | "delivered" | "lost";

export interface ShipmentRow {
  id: string;
  orderId: string;
  carrier: string;
  trackingNumber: string | null;
  status: ShipmentStatus;
  shippedAt: Date | null;
  deliveredAt: Date | null;
}

const COLUMNS = `id, order_id AS "orderId", carrier, tracking_number AS "trackingNumber",
  status, shipped_at AS "shippedAt", delivered_at AS "deliveredAt"`;

export class ShipmentGateway {
  constructor(private readonly db: SqlClient) {}

  async findById(id: string): Promise<ShipmentRow | null> {
    const { rows } = await this.db.query<ShipmentRow>(`SELECT ${COLUMNS} FROM shipments WHERE id = $1`, [id]);
    return rows[0] ?? null;
  }

  async findByOrder(orderId: string): Promise<ShipmentRow[]> {
    const { rows } = await this.db.query<ShipmentRow>(
      `SELECT ${COLUMNS} FROM shipments WHERE order_id = $1 ORDER BY shipped_at NULLS LAST`,
      [orderId],
    );
    return rows;
  }

  async findOpenByCarrier(carrier: string, limit = 500): Promise<ShipmentRow[]> {
    const { rows } = await this.db.query<ShipmentRow>(
      `SELECT ${COLUMNS} FROM shipments
        WHERE carrier = $1 AND status IN ('pending', 'in_transit')
        ORDER BY shipped_at LIMIT $2`,
      [carrier, limit],
    );
    return rows;
  }

  async insert(row: Omit<ShipmentRow, "deliveredAt">): Promise<void> {
    await this.db.query(
      `INSERT INTO shipments (id, order_id, carrier, tracking_number, status, shipped_at)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [row.id, row.orderId, row.carrier, row.trackingNumber, row.status, row.shippedAt],
    );
  }

  async updateTracking(id: string, trackingNumber: string, shippedAt: Date): Promise<number> {
    const { rowCount } = await this.db.query(
      `UPDATE shipments SET tracking_number = $2, status = 'in_transit', shipped_at = $3
        WHERE id = $1 AND status = 'pending'`,
      [id, trackingNumber, shippedAt],
    );
    return rowCount;
  }

  /** Returns the number of rows changed, so callers can detect a lost race. */
  async markDelivered(id: string, deliveredAt: Date): Promise<number> {
    const { rowCount } = await this.db.query(
      `UPDATE shipments SET status = 'delivered', delivered_at = $2
        WHERE id = $1 AND status = 'in_transit'`,
      [id, deliveredAt],
    );
    return rowCount;
  }
}
```

一个处理某家承运商追踪数据源的事务脚本使用了入口，而从不接触 SQL：

```typescript
interface CarrierEvent { trackingNumber: string; shipmentId: string; type: "delivered" | "lost"; at: Date }

export async function applyCarrierEvents(
  shipments: ShipmentGateway,
  events: CarrierEvent[],
): Promise<{ applied: number; skipped: string[] }> {
  let applied = 0;
  const skipped: string[] = [];

  for (const event of events) {
    if (event.type !== "delivered") {
      skipped.push(event.shipmentId);
      continue;
    }
    const changed = await shipments.markDelivered(event.shipmentId, event.at);
    if (changed === 1) applied++;
    else skipped.push(event.shipmentId); // unknown id, or not in transit
  }
  return { applied, skipped };
}

// In tests, a fake gateway stands in for the database.
class FakeShipmentGateway extends ShipmentGateway {
  delivered = new Map<string, Date>();
  constructor(private readonly inTransit: Set<string>) {
    super({ query: async () => ({ rows: [], rowCount: 0 }) });
  }
  override async markDelivered(id: string, at: Date): Promise<number> {
    if (!this.inTransit.has(id)) return 0;
    this.inTransit.delete(id);
    this.delivered.set(id, at);
    return 1;
  }
}
```

`shipments` 的全部八个查询现在都住在 `ShipmentGateway` 中。重命名一个列只需要修改一个文件，每一条语句都使用绑定参数而不是字符串拼接，而数据库管理员可以通过阅读这个类来了解哪些索引是重要的。入口从更新操作中返回行数，使脚本可以注意到一次条件更新何时没有匹配到任何行，这是一种防范并发修改的简单而有效的措施。

## 何时使用

- 你的领域逻辑是以[事务脚本](../事务脚本/)或[表模块](../表模块/)的形式编写的，而你希望把 SQL 从中移出去。
- 你更喜欢手工编写 SQL（为了性能、清晰性或特定于数据库的特性），但又希望它是有组织的。
- 平台天然地使用记录集或普通的数据行对象，所以没有需要映射到的领域对象。
- 你需要一条接缝，以便在没有数据库的情况下测试业务逻辑。
- 你在包裹存储过程或视图，并希望每一组都通过一个带类型的接口暴露出来。

## 何时不使用

- 你有一个丰富的[领域模型](../领域模型/)。一个[数据映射器](../数据映射器/)或[仓储](../仓储/)更合适，因为一个表入口会迫使你的服务在各处手工地把数据行转换为对象。
- 你的逻辑天然是按行的，而你希望每一条记录都有一个对象；考虑[行数据入口](../行数据入口/)或[活动记录](../活动记录/)。
- 一个对象关系映射器或查询构建器已经给了你带类型的、可组合的查询，而再包裹一层只会增加一个没有好处的层次。
- 查询主要是跨越许多张表的即席报表；按表的入口是错误的单位，而一个[查询对象](../查询对象/)或专门的读模型更合适。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 一张表的所有 SQL 都在一个可以找到、可以审查的地方 | 映射了表的结构，所以并没有向调用者隐藏模式 |
| 非常简单：没有映射元数据，没有身份追踪 | 调用者处理的是数据行，而不是富有行为的对象 |
| 可以使用手工调优的 SQL 和特定于数据库的特性 | 随着查询变体的增长，查找方法会成倍增加 |
| 很容易在测试中伪造 | 跨表的查询不属于任何一个单独的入口 |
| 适合过程式和记录集的代码风格 | 没有内置的变更追踪或[工作单元](../工作单元/) |

核心矛盾在于简单性与抽象之间。表数据入口差不多是数据库之上最轻薄的有用层次：它隐藏的是 SQL，而不是结构。这正是事务脚本和表模块代码所需要的，也恰恰是领域模型所不需要的，因为领域想要的是对象，而不是数据行。另一个压力是方法的蔓延：每一个新的筛选条件往往都会变成一个新的查找方法。让查找方法以真实的用例来命名，而当组合数量爆炸时，接受一个小的条件对象，而不是增加 `findByCarrierAndStatusAndDateRange`。

## 实现要点

- **始终绑定参数。** 使用[预编译语句](https://en.wikipedia.org/wiki/Prepared_statement)或驱动程序的占位符。入口是强制执行这一点的天然场所。
- **让调用者拥有事务。** 从调用者那里接收一个连接或事务，或者在每一个工作单元构造时接收它，使好几个入口可以参与到同一个事务中。
- **返回普通的数据。** 带类型的对象、数组或记录集形式的数据行。避免返回会泄露数据库库的特定于驱动程序的类型。
- **只映射一次列名。** 在入口中使用列别名或一个小的映射函数，使调用者看到一致的字段名。
- **报告受影响的行数。** 从更新操作中返回行数，让调用者可以在不进行额外读取的情况下检测到竞争和缺失的数据行。
- **对入口进行集成测试。** 针对一个真实的数据库引擎（常常在一个容器中）测试每一个入口，并对它上方的逻辑使用伪造实现。
- **一张表，宽松地理解。** 一个入口也可以包裹一个视图或一组存储过程，而一个连接了某张查找表的查询，通常住在它所服务的主表的入口中。

## 已知应用

- 来自 Core J2EE Patterns 目录的 DAO 模式，在使用 JDBC 的 Java 应用程序中被广泛使用。
- Spring 的 `JdbcTemplate` 和 Microsoft 的 ADO.NET `TableAdapter` 类，是构建表入口的常见构建块。
- 许多建立在 `pg`、Knex 或 Kysely 之上的 Node.js 代码库，把它们的查询组织为每张表一个模块，这就是这个模式。

## 相关模式

- [行数据入口](../行数据入口/)：每一行一个对象，而不是每一张表一个。
- [活动记录](../活动记录/)：加上了业务逻辑的行入口。
- [数据映射器](../数据映射器/)：把丰富的领域对象映射到数据表；与一个领域模型一起使用。
- [仓储](../仓储/)：一个基于领域聚合的、类似集合的接口，常常建立在映射器之上。
- [网关](../网关/)：这个模式所特化的一般性模式。
- [表模块](../表模块/)：它天然的搭档，使用入口所返回的记录集。
- [事务脚本](../事务脚本/)：另一个常见的调用者。
- [记录集](../记录集/)：在基于记录集的平台上一种典型的返回类型。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，第 10 章，“Data Source Architectural Patterns”。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Table Data Gateway”，PoEAA 目录。<https://martinfowler.com/eaaCatalog/tableDataGateway.html>
- Martin Fowler，“Gateway”，martinfowler.com，2021 年。<https://martinfowler.com/articles/gateway-pattern.html>
- Deepak Alur、John Crupi 和 Dan Malks，*Core J2EE Patterns: Best Practices and Design Strategies*，第 2 版，Prentice Hall，2003 年。数据访问对象模式。
- Spring Framework 文档，“Using the JDBC Core Classes to Control Basic JDBC Processing and Error Handling”。<https://docs.spring.io/spring-framework/reference/data-access/jdbc/core.html>
- OWASP，“SQL Injection Prevention Cheat Sheet”。<https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html>
- Wikipedia，“Table data gateway”。<https://en.wikipedia.org/wiki/Table_data_gateway>
- Wikipedia，“Data access object”。<https://en.wikipedia.org/wiki/Data_access_object>
