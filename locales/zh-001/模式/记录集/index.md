---
title: 记录集
slug: 记录集
category: enterprise-application
kind: pattern
summary: 表格数据在内存中的一种表示，它看起来像一次 SQL 查询的结果，但可以被四处传递、编辑，并写回数据库。
aliases:
  - 数据集
  - 行集
  - 断开连接的结果集
  - Data Set
  - Row Set
  - Disconnected Result Set
tags:
  - persistence
  - data-access
  - tabular-data
  - databases
related:
  - 表模块
  - 表数据入口
  - 工作单元
  - 数据传输对象
  - 行数据入口
  - 事务脚本
  - 领域模型
  - 乐观离线锁
---
# 记录集

## 概要

记录集把一次查询结果的行和列保存在内存中，与产生它们的数据库连接相分离。应用程序的其余部分可以读取它、过滤它、把它绑定到一个表格控件、修改其中的值，再把它交回去保存，所有这些都通过一个与数据表形状相对应的接口来完成。它是让[表模块](../表模块/)变得切实可行的数据结构，也是 ADO.NET 等平台围绕其构建工具的数据结构。

## 别名

数据集（ADO.NET 的 `DataSet` 和 `DataTable`）、行集（Java 的 `javax.sql.RowSet` 家族）、[recordset](https://en.wikipedia.org/wiki/Recordset)（经典 ADO 和 Microsoft Access）、断开连接的结果集。

## 意图

给应用程序一个表格结构，它看起来与一次 SQL 查询所返回的东西完全一样，却独立于连接而存在，可以被对 SQL 一无所知的代码操作，并且记得发生了什么变化，使这些变化可以被写回。

## 问题

你在运营一个批发订货的后台办公系统。销售人员在一个表格控件中打开一位客户的未结订单，调整若干明细行上的数量和折扣，删除一行，再增加一行，然后按下保存。中间的业务逻辑会重新计算明细行的总额并检查信用额度。数据天然是表格式的：屏幕显示的是行，数据库存储的是行，而大多数规则（“汇总这位客户打折后的金额”）都是面向集合的。

如果你用一个[领域模型](../领域模型/)来构建它，你要为订单和明细行编写类，用一个[数据映射器](../数据映射器/)来映射它们，再为表格控件转换回行。对于大部分只是对列进行算术运算的逻辑来说，这是很多的机制。

如果你转而用一个原始的数据库游标来读取行，你会碰上其他的问题。诸如一个只能向前的 JDBC `ResultSet` 之类的游标与一个打开的连接绑在一起，所以你无法在用户编辑五分钟的期间一直持有它。它是只读的，或者只能别扭地进行更新。它不记得用户修改了哪些行，所以在保存时你要么重写每一行，要么手工进行比对。而计算总额的业务逻辑必须针对你碰巧使用的那个驱动程序 API 来编写。

你想要的是介于两者之间的东西：一个表格形状的对象，你可以从一次查询填充它、断开连接、把它交给表格控件和业务逻辑，然后再与数据库进行协调。

## 背景与制约因素

- **逻辑是表格式的。** 对列进行的集合操作是自然的；对象图增加不了多少东西。
- **连接是稀缺的。** 你无法在用户的整个编辑会话期间持有一个数据库连接。
- **用户界面工具想要数据表。** 数据绑定的表格控件、报表和电子表格直接消费行和列。
- **变化必须被追踪。** 保存时应当只发出实际发生的那些插入、更新和删除。
- **模式耦合。** 一个与数据表相对应的结构让每一个调用者都依赖于列名，所以一次模式变化会向外扩散。
- **类型。** 通过字符串进行的通用列访问很灵活，但容易出错；生成的有类型的包装器更安全，但需要工具支持。

## 解决方案

构建（或者从你的平台中采用）一个类，它持有一组数据表，每一个数据表都有一个列模式和一个行的列表。通过一个[表数据入口](../表数据入口/)从一次查询填充它，然后关闭连接。处理这些数据的代码通过记录集的接口来读写列的值。每一行都保留它的原始值和一个状态标志（未改变、已添加、已修改、已删除），所以记录集充当了它自己的小型[工作单元](../工作单元/)：当你保存时，入口会请求这些变化，并只写入它们。

Fowler 的 PoEAA 强调了两项特性。第一，记录集应当看起来与一次查询结果完全一样，使通用的工具（表格控件、报表、导出）可以消费它，而无需了解你的领域。第二，它应当很容易与数据源断开连接，并在内存中进行操作。他还区分了隐式接口（`row["discount"]`）与显式接口（`row.discount`），并在平台能够生成它的地方偏爱显式的、有类型的访问。

参与者：

- **记录集**：一个或多个数据表的容器，带有模式和变化追踪。
- **行**：当前值、原始值和一个状态标志。
- **表数据入口**：运行填充记录集的查询，并把它的变化应用回去。
- **表模块**或**事务脚本**：读取和编辑记录集的业务逻辑。
- **表现层**：直接绑定到记录集的表格控件和表单。

## 结构

```mermaid
sequenceDiagram
    participant UI as Order grid
    participant TM as OrderLinesModule
    participant RS as Record Set
    participant GW as OrderLineGateway
    participant DB as Database
    UI->>GW: loadOpenLines(customerId)
    GW->>DB: SELECT ... FROM order_lines
    DB-->>GW: rows
    GW-->>RS: fill and disconnect
    UI->>RS: edit quantity, delete row, add row
    UI->>TM: recalculate(rs)
    TM->>RS: write line totals
    UI->>GW: save(rs)
    GW->>RS: getChanges()
    GW->>DB: INSERT / UPDATE / DELETE (only changed rows)
    GW->>RS: acceptChanges()
```

入口是唯一接触数据库的参与者。在加载和保存之间，记录集是一个普通的内存对象：表格控件编辑它，模块在它之上进行计算，而没有人持有连接。

## 示例

一个带有变化追踪的最小的有类型记录集，一个填充和保存它的入口，以及一个应用折扣规则的表模块。数据库客户端可以是任何带有 `query(text, params)` 方法的驱动程序，就像 `pg` 所提供的那样。

```typescript
// record-set.ts
export type RowState = "unchanged" | "added" | "modified" | "deleted";

export class Row<T extends object> {
  private current: T;
  private original: T | undefined;
  state: RowState;

  constructor(values: T, state: RowState = "unchanged") {
    this.current = { ...values };
    this.original = state === "added" ? undefined : { ...values };
    this.state = state;
  }

  get<K extends keyof T>(column: K): T[K] {
    return this.current[column];
  }

  set<K extends keyof T>(column: K, value: T[K]): void {
    if (this.state === "deleted") throw new Error("cannot edit a deleted row");
    if (this.current[column] === value) return;
    this.current = { ...this.current, [column]: value };
    if (this.state === "unchanged") this.state = "modified";
  }

  delete(): void {
    this.state = "deleted";
  }

  values(): Readonly<T> {
    return this.current;
  }

  originalValues(): Readonly<T> | undefined {
    return this.original;
  }

  accept(): void {
    this.original = { ...this.current };
    this.state = "unchanged";
  }
}

export class RecordSet<T extends object> {
  private rows: Row<T>[] = [];

  constructor(readonly tableName: string, readonly columns: readonly (keyof T & string)[]) {}

  static fill<T extends object>(table: string, columns: readonly (keyof T & string)[], data: T[]): RecordSet<T> {
    const rs = new RecordSet<T>(table, columns);
    rs.rows = data.map((d) => new Row(d));
    return rs;
  }

  add(values: T): Row<T> {
    const row = new Row(values, "added");
    this.rows.push(row);
    return row;
  }

  /** Rows a user or grid should see: everything not deleted. */
  visible(): Row<T>[] {
    return this.rows.filter((r) => r.state !== "deleted");
  }

  getChanges(): Row<T>[] {
    return this.rows.filter((r) => r.state !== "unchanged");
  }

  acceptChanges(): void {
    this.rows = this.rows.filter((r) => r.state !== "deleted");
    for (const r of this.rows) r.accept();
  }
}
```

入口填充记录集，然后只写回发生了变化的东西。更新会检查原始的 `version`，使一次并发的编辑被检测出来，而不是被悄悄地覆盖。

```typescript
// order-line-gateway.ts
import { RecordSet } from "./record-set.js";

export interface Db {
  query<R = unknown>(text: string, params?: unknown[]): Promise<{ rows: R[]; rowCount: number | null }>;
}

export interface OrderLine {
  id: string;
  orderId: string;
  sku: string;
  quantity: number;
  unitPriceCents: number;
  discountPct: number;
  lineTotalCents: number;
  version: number;
}

const COLUMNS = ["id", "orderId", "sku", "quantity", "unitPriceCents", "discountPct", "lineTotalCents", "version"] as const;

export class OrderLineGateway {
  constructor(private readonly db: Db) {}

  async loadOpenLines(customerId: string): Promise<RecordSet<OrderLine>> {
    const { rows } = await this.db.query<OrderLine>(
      `SELECT l.id, l.order_id AS "orderId", l.sku, l.quantity,
              l.unit_price_cents AS "unitPriceCents", l.discount_pct AS "discountPct",
              l.line_total_cents AS "lineTotalCents", l.version
         FROM order_lines l JOIN orders o ON o.id = l.order_id
        WHERE o.customer_id = $1 AND o.status = 'open'`,
      [customerId],
    );
    return RecordSet.fill("order_lines", COLUMNS, rows);
  }

  async save(rs: RecordSet<OrderLine>): Promise<void> {
    await this.db.query("BEGIN");
    try {
      for (const row of rs.getChanges()) {
        const v = row.values();
        if (row.state === "added") {
          await this.db.query(
            `INSERT INTO order_lines (id, order_id, sku, quantity, unit_price_cents, discount_pct, line_total_cents, version)
             VALUES ($1, $2, $3, $4, $5, $6, $7, 1)`,
            [v.id, v.orderId, v.sku, v.quantity, v.unitPriceCents, v.discountPct, v.lineTotalCents],
          );
        } else if (row.state === "modified") {
          const res = await this.db.query(
            `UPDATE order_lines SET quantity = $1, discount_pct = $2, line_total_cents = $3, version = version + 1
              WHERE id = $4 AND version = $5`,
            [v.quantity, v.discountPct, v.lineTotalCents, v.id, row.originalValues()!.version],
          );
          if (res.rowCount !== 1) throw new Error(`order line ${v.id} was changed by someone else`);
        } else if (row.state === "deleted" && row.originalValues()) {
          // rows added and deleted in the same session never reached the database
          await this.db.query("DELETE FROM order_lines WHERE id = $1 AND version = $2", [v.id, row.originalValues()!.version]);
        }
      }
      await this.db.query("COMMIT");
      rs.acceptChanges();
    } catch (err) {
      await this.db.query("ROLLBACK");
      throw err;
    }
  }
}
```

业务逻辑是一个一次性处理整个集合的表模块：

```typescript
// order-lines-module.ts
import { RecordSet } from "./record-set.js";
import { OrderLine, OrderLineGateway } from "./order-line-gateway.js";

export class OrderLinesModule {
  constructor(private readonly lines: RecordSet<OrderLine>) {}

  /** Volume discount: 5% off any line of 100 units or more. */
  applyVolumeDiscounts(): void {
    for (const row of this.lines.visible()) {
      if (row.get("quantity") >= 100 && row.get("discountPct") < 5) row.set("discountPct", 5);
    }
  }

  recalculateTotals(): void {
    for (const row of this.lines.visible()) {
      const gross = row.get("quantity") * row.get("unitPriceCents");
      row.set("lineTotalCents", Math.round(gross * (1 - row.get("discountPct") / 100)));
    }
  }

  openBalanceCents(): number {
    return this.lines.visible().reduce((sum, r) => sum + r.get("lineTotalCents"), 0);
  }
}

// usage in an application service
export async function updateOpenOrders(
  gateway: OrderLineGateway,
  customerId: string,
  edits: { lineId: string; quantity: number }[],
  creditLimitCents: number,
): Promise<number> {
  const lines = await gateway.loadOpenLines(customerId); // connection released here
  for (const e of edits) {
    const row = lines.visible().find((r) => r.get("id") === e.lineId);
    if (row) row.set("quantity", e.quantity);
  }
  const module = new OrderLinesModule(lines);
  module.applyVolumeDiscounts();
  module.recalculateTotals();
  const balance = module.openBalanceCents();
  if (balance > creditLimitCents) throw new Error("edit would exceed the customer's credit limit");
  await gateway.save(lines); // only changed rows are written
  return balance;
}
```

有类型的 `get` 和 `set` 给了你 Fowler 所说的显式接口：一个拼写错误的列名是一个编译错误，而不是一个运行时的 `undefined`。

## 何时使用

- 你的业务逻辑被组织为[表模块](../表模块/)或[事务脚本](../事务脚本/)，并且大部分是在行的集合上进行操作。
- 你的平台对记录集有很强的支持（ADO.NET、Delphi、Java `RowSet`），并且有绑定到它的数据感知用户界面控件。
- 用户在表格控件中编辑表格数据并批量保存，而你希望只写入真正的变化。
- 你需要一个通用的、与模式形状一致的容器，在各层之间或者向报表和导出工具传递查询结果。
- 在数据被查看或编辑期间，你必须释放数据库连接。

## 何时不使用

- 领域逻辑很丰富，带有属于实体的行为以及跨越对象图的不变量。使用一个带有[数据映射器](../数据映射器/)的[领域模型](../领域模型/)。
- 每一行都有它自己有意义的行为，而逻辑很简单：[活动记录](../活动记录/)或[行数据入口](../行数据入口/)让代码待在数据旁边。
- 你在跨越一条服务边界向你无法控制的客户端发送数据。一个专门构建的[数据传输对象](../数据传输对象/)提供一份稳定的契约；一个记录集会泄露你的数据表模式。
- 你只需要把一个大型结果流式地处理一次。一个只能向前的游标所使用的内存，远少于把每一行都物化出来。
- 你的语言和工具对记录集没有良好的支持，而你将为了单个界面而自己编写变化追踪。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 与数据库相对应，所以映射是微不足道的。 | 让记录集的每一个使用者都与数据表模式耦合在一起。 |
| 可以离线工作：在编辑期间不持有连接。 | 把整个结果保存在内存中。 |
| 内置的变化追踪只保存发生了变化的东西。 | 如果没有有类型的包装器，通用的字符串键访问很容易出错。 |
| 通用的工具（表格控件、报表、导出）直接消费它。 | 行为在行上没有自然的归宿，所以逻辑会散布在各个模块中。 |
| 与面向集合的表模块逻辑自然地配合。 | 不适合作为服务之间的公共传输格式。 |

核心矛盾在于便利性与耦合之间。一个记录集之所以便利，恰恰是因为它是数据库在内存中的形状：没有映射，丰富的工具支持，免费的变化追踪。同样的特性意味着你的表现层、逻辑，有时还有你的集成，全都知道列名。对于一个界面就是数据表的后台办公应用程序来说，这是一笔划算的交易；而对于一个模型和模式应当独立演进的领域来说，这是一笔糟糕的交易。

## 实现要点

- **偏爱显式接口。** ADO.NET 的有类型数据集和上面的泛型 `Row<T>` 都能在编译时捕获列错误。隐式的、字符串键的访问只对通用工具来说是可以接受的。
- **保留原始值。** 它们让入口能够为[乐观离线锁](../乐观离线锁/)检查构建精确的 `WHERE` 子句，并让你在发生冲突时向用户展示“你的值与他们的值”。
- **保存时顺序很重要。** 当一个记录集中有好几个相关的数据表时，先插入父表再插入子表，先删除子表再删除父表，就像一个[工作单元](../工作单元/)所做的那样。
- **限制大小。** 对结果进行分页或限制查询；一个为表格控件加载 200,000 行的记录集，早在用户滚动之前就会耗尽内存。
- **把填充与逻辑分开。** 入口拥有 SQL；模块拥有规则。如果业务代码开始针对记录集构建查询，它就正在变成一个入口。
- **用字面数据进行测试。** 因为记录集是普通的数据，测试可以用 `RecordSet.fill` 和一个行的数组来构造一个记录集，而不需要数据库。

## 已知应用

- ADO.NET 的 `DataSet`、`DataTable` 和 `DataRow`，带有 `RowState`、`GetChanges` 和 `AcceptChanges`，通过 `DataAdapter` 进行更新。
- Java 的 `javax.sql.rowset.CachedRowSet`，一个断开连接的、可滚动的、可更新的行集，它可以把变化同步回它的数据源。
- Visual Basic 和 Active Server Pages 应用程序中的经典 ADO `Recordset` 对象，包括带有批量更新的断开连接的记录集。
- Delphi 的 `TClientDataSet`（以及后来的 FireDAC 数据集），许多数据感知桌面应用程序的支柱。

## 相关模式

- [表模块](../表模块/)：记录集被设计来服务的那种业务逻辑风格。
- [表数据入口](../表数据入口/)：从查询填充记录集，并应用它们的变化。
- [工作单元](../工作单元/)：记录集为它自己的行所扮演的变化追踪角色。
- [数据传输对象](../数据传输对象/)：一个记录集可以充当一个通用的 DTO；而跨越服务边界时，一个专门的 DTO 更安全。
- [行数据入口](../行数据入口/)：每行一个对象，而不是为整个结果使用一个结构。
- [事务脚本](../事务脚本/)：另一种常常直接在记录集上工作的过程式风格。
- [领域模型](../领域模型/)：当逻辑对于数据表来说过于丰富时的替代方案。
- [乐观离线锁](../乐观离线锁/)：使用记录集的原始值来检测相互冲突的编辑。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。第 18 章“Base Patterns”描述了记录集；第 9 章展示了它与表模块的配合。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Record Set”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/recordSet.html>
- Microsoft，“DataSets, DataTables, and DataViews”，ADO.NET 文档。<https://learn.microsoft.com/en-us/dotnet/framework/data/adonet/dataset-datatable-dataview/>
- Microsoft，“DataSet Class”，.NET API 参考。<https://learn.microsoft.com/en-us/dotnet/api/system.data.dataset>
- Oracle，“CachedRowSet”，Java Platform SE 8 API 文档。<https://docs.oracle.com/javase/8/docs/api/javax/sql/rowset/CachedRowSet.html>
- Oracle，“ResultSet”，Java Platform SE 8 API 文档。<https://docs.oracle.com/javase/8/docs/api/java/sql/ResultSet.html>
- Wikipedia，“Recordset”。<https://en.wikipedia.org/wiki/Recordset>
- Wikipedia，“ADO.NET”。<https://en.wikipedia.org/wiki/ADO.NET>
