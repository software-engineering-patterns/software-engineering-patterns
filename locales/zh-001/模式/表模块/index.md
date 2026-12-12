---
title: 表模块
slug: 表模块
category: enterprise-application
kind: pattern
summary: 把每一张数据库表的业务逻辑放在一个类中，由它对该表数据行的整个记录集进行操作，而不是每一行一个对象。
aliases: []
tags:
  - poeaa
  - domain-logic
  - record-set
  - persistence
related:
  - 事务脚本
  - 领域模型
  - 记录集
  - 表数据入口
  - 服务层
  - 行数据入口
---
# 表模块

## 概要

表模块是一个单一的类，它持有一张[数据库表](https://en.wikipedia.org/wiki/Table_%28database%29)（或视图）所有数据行的业务逻辑。你拥有的不是每一张发票一个 `Invoice` 对象，而是一个包裹着发票数据行的[记录集](../记录集/)的 `InvoiceModule` 实例，它的方法接收一个行标识符：`module.amountDue(invoiceId)`。它给了你比一堆过程更多的结构，同时保留了数据的表格形态，这让它天然地适合那些围绕记录集构建的平台。

## 意图

按表来组织领域逻辑，使每一张表的规则都住在一个地方，同时让数据保持数据库、数据访问层和数据绑定的 UI 组件已经能够理解的表格形式。

## 问题

你维护着一个应收账款应用程序，它构建在一个数据访问库会返回由数据行构成的表（一个内存中的 `DataTable`、一个结果集或一个数据框）的平台之上。屏幕直接绑定到这些表上：一个未结发票的网格，一个显示一位客户的表单。业务逻辑不多，但实实在在。一张发票的应付金额是它的总额减去已付款项。当到期日已过并且仍有欠款时，一张发票就逾期了。滞纳金取决于客户的付款条件。付款按照最早的发票优先的顺序进行冲销。

最初的代码把这些逻辑放在事务脚本和 UI 事件处理器中。“应付金额”在四个地方被计算：发票网格、催款信作业、客户对账单以及付款屏幕。其中一处忘记了减去贷项通知单。

一个完整的[领域模型](../领域模型/)意味着要把每一行都映射为对象再映射回来，与一个其工具（网格、报表、数据绑定）全都期望使用表的平台作斗争。你希望每个概念都有一个归宿，而又不放弃记录集。

## 背景与制约因素

- **平台讲的是表的语言。** 数据访问返回记录集，而 UI 和报表工具直接绑定到它们上面。
- **逻辑应当有一个归宿。** 关于发票的规则应当住在一个地方，而不是分散在事件处理器和脚本中。
- **集合操作很常见。** 许多操作都跨越许多行进行：未结清总额，把一笔付款冲销到最早的发票上，列出逾期的账户。
- **不需要对象身份。** 数据行由键来标识，把每一行包裹在它自己的对象中不会带来任何好处。
- **复杂度适中。** 有一些规则，但相互作用的规则还没有多到需要多态、继承或细粒度对象的程度。
- **对象之间无法直接相互引用。** 跨行和跨表的逻辑必须经过键，这限制了这个模式能够扩展的程度。

## 解决方案

为每一张对业务逻辑而言重要的表创建一个类。用一个包含它应当操作的数据行的记录集来构造它（这个记录集常常由一个[表数据入口](../表数据入口/)来加载）。每一个关乎单行的方法都接收该行的键。关乎多行的方法在整个集合上进行操作。修改作用于记录集，然后由入口把它写回去。

参与者有：

- **表模块**：每张表一个类，例如 `InvoiceModule` 或 `CustomerModule`。它自身没有身份；每一个记录集一个实例，而不是每一行一个。
- **记录集**：模块所包裹的内存中的表格数据，通常与数据库查询产生的结构相同。
- **表数据入口**：用 SQL 加载和保存记录集。模块本身不包含 SQL。
- **调用者**：一个[服务层](../服务层/)操作、一个事务脚本或一个展示层，它们向模块询问答案并请求修改。

与[事务脚本](../事务脚本/)相比，表模块按名词（发票）、而不是按动词（冲销付款）来组织逻辑。与[领域模型](../领域模型/)相比，它是每张表一个实例，而不是每行一个，所以你无法使用按行的多态或丰富的对象图。

## 结构

```mermaid
flowchart LR
    S[Service or screen] --> IM[InvoiceModule]
    S --> CM[CustomerModule]
    IM --> RS1[(Invoice record set)]
    CM --> RS2[(Customer record set)]
    G[InvoiceGateway] -->|loads, saves| RS1
    G2[CustomerGateway] -->|loads, saves| RS2
    G --> DB[(Database)]
    G2 --> DB
    UI[Data-bound grid] --> RS1
```

一个服务通过入口加载记录集，并把每一个记录集交给它的模块。模块回答问题，并按键修改数据行。一个数据绑定的网格可以显示模块刚刚更新过的同一个记录集，这是这个模式在基于记录集的平台上最主要的便利之处。当工作完成时，入口把被修改过的数据行持久化。

## 示例

TypeScript 没有内置的 `DataTable`，所以这个示例使用了一个小小的记录集类。在一个真实的代码库中，记录集可能来自你的驱动程序、一个数据框库或一个生成的类型。

```typescript
// A minimal record set: rows plus key lookup and change tracking.
export class RecordSet<Row extends { id: string }> {
  private readonly byId: Map<string, Row>;
  private readonly dirty = new Set<string>();

  constructor(readonly rows: Row[]) {
    this.byId = new Map(rows.map((r) => [r.id, r]));
  }
  get(id: string): Row {
    const row = this.byId.get(id);
    if (!row) throw new Error(`No row with id ${id}`);
    return row;
  }
  update(id: string, changes: Partial<Omit<Row, "id">>): void {
    Object.assign(this.get(id), changes);
    this.dirty.add(id);
  }
  changedRows(): Row[] {
    return [...this.dirty].map((id) => this.get(id));
  }
}

export interface InvoiceRow {
  id: string;
  customer_id: string;
  issued_on: Date;
  due_on: Date;
  total_cents: number;
  paid_cents: number;
  credited_cents: number;
  status: "open" | "paid" | "void";
}

export class InvoiceModule {
  constructor(private readonly invoices: RecordSet<InvoiceRow>) {}

  amountDue(invoiceId: string): number {
    const row = this.invoices.get(invoiceId);
    if (row.status === "void") return 0;
    return Math.max(0, row.total_cents - row.paid_cents - row.credited_cents);
  }

  isOverdue(invoiceId: string, today: Date): boolean {
    return this.invoices.get(invoiceId).due_on < today && this.amountDue(invoiceId) > 0;
  }

  outstandingFor(customerId: string): number {
    return this.invoices.rows
      .filter((r) => r.customer_id === customerId)
      .reduce((sum, r) => sum + this.amountDue(r.id), 0);
  }

  overdueInvoiceIds(today: Date): string[] {
    return this.invoices.rows.filter((r) => this.isOverdue(r.id, today)).map((r) => r.id);
  }

  /** Apply a payment to the customer's oldest open invoices first. Returns any unapplied remainder. */
  applyPayment(customerId: string, amountCents: number): number {
    let remaining = amountCents;
    const open = this.invoices.rows
      .filter((r) => r.customer_id === customerId && this.amountDue(r.id) > 0)
      .sort((a, b) => a.issued_on.getTime() - b.issued_on.getTime());

    for (const row of open) {
      if (remaining === 0) break;
      const applied = Math.min(remaining, this.amountDue(row.id));
      const paid = row.paid_cents + applied;
      remaining -= applied;
      this.invoices.update(row.id, {
        paid_cents: paid,
        status: paid + row.credited_cents >= row.total_cents ? "paid" : "open",
      });
    }
    return remaining;
  }
}
```

一个服务操作通过一个入口加载记录集，让模块完成工作，并在一个事务中保存被修改过的数据行：

```typescript
interface Tx {}
interface Database { transaction<T>(work: (tx: Tx) => Promise<T>): Promise<T> }
interface InvoiceGateway {
  findOpenByCustomer(tx: Tx, customerId: string): Promise<InvoiceRow[]>;
  updatePayments(tx: Tx, rows: InvoiceRow[]): Promise<void>;
}
interface CreditGateway {
  insert(tx: Tx, customerId: string, amountCents: number): Promise<void>;
}

export async function receivePayment(
  db: Database,
  gateways: { invoices: InvoiceGateway; credits: CreditGateway },
  customerId: string,
  amountCents: number,
): Promise<{ unappliedCents: number }> {
  return db.transaction(async (tx) => {
    const rows = new RecordSet(await gateways.invoices.findOpenByCustomer(tx, customerId));
    const module = new InvoiceModule(rows);

    const unapplied = module.applyPayment(customerId, amountCents);
    await gateways.invoices.updatePayments(tx, rows.changedRows());
    if (unapplied > 0) await gateways.credits.insert(tx, customerId, unapplied);

    return { unappliedCents: unapplied };
  });
}
```

应付金额的规则现在只存在于一个地方，即 `InvoiceModule.amountDue`，而对账单作业、催款作业和付款屏幕都去询问模块，而不是重新计算它。模块也很容易进行单元测试：用一个字面量数组构建一个 `RecordSet`，然后调用它的方法。模块做不到的，是给一张单独的发票它自己的行为。如果批发发票和零售发票需要不同的滞纳金规则，你最终会在模块内部针对一个类型列进行分支，这就是一个[领域模型](../领域模型/)会更合适的信号。

## 何时使用

- 你的平台和工具是围绕记录集构建的：.NET 的 `DataSet` 和 `DataTable`、数据绑定的网格和报表，或者以数据框为中心的代码。
- 业务逻辑适中：多于几个脚本能够干净地容纳的程度，少于一个丰富的对象模型所需要的程度。
- 大部分的逻辑同时在一张表的许多行上进行操作（总计、分摊、批量状态变更）。
- 你希望每一张表的规则都在一个类中，而又不必付出把每一行都映射为一个对象的代价。
- 屏幕直接绑定到表格数据上，而你希望同样的数据原封不动地流经业务逻辑。

## 何时不使用

- 领域需要按行的多态、继承或对象之间丰富的关系。使用一个[领域模型](../领域模型/)。
- 逻辑非常单薄，每项操作一个过程会更清晰；使用[事务脚本](../事务脚本/)。
- 你的语言和库没有提供一个方便的记录集抽象，而你将不得不仅仅为了这个模式去构建并维护一个。
- 规则以复杂的方式跨越好几张表，以至于每一个方法都需要三个模块和一把外键才能回答一个问题。
- 记录集会非常大，所以把一整张表的数据行加载到内存中是不切实际的。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每一张表的规则都有一个归宿，消除了脚本中存在的重复 | 没有按行的身份，所以没有按行的多态或对象图 |
| 可以与记录集、数据绑定和报表工具协同工作 | 跨表的逻辑需要在模块之间传递键 |
| 天然地适合跨越许多行的基于集合的操作 | 特定于类型的行为会变成针对列的条件语句 |
| 映射代码很少：数据保持为表格形式 | 把逻辑与表结构耦合在一起；模式的变化会波及模块 |
| 很容易用内存中的记录集进行测试 | 如今在 .NET 和以数据为中心的环境之外不太常见 |

核心矛盾在于结构与数据的形态之间。表模块增加了事务脚本所缺少的结构，按表来组织规则，但它有意地让数据保持为表，所以它无法表达一个领域模型所能表达的细粒度行为。Fowler 把它定位为中间的选项：当你的环境鼓励使用记录集、而逻辑既不琐碎也不极其错综复杂时，选择它。当你发现自己在好几个方法中都写着 `if (row.kind === ...)` 时，这些数据就想要成为对象了。

## 实现要点

- **实例还是静态。** Fowler 把表模块描述为包裹着一个记录集的实例，同时也提到了一种静态的变体，其方法把记录集作为参数接收。实例更容易测试，并且可以携带诸如缓存的查找表之类的状态。
- **传递键，而不是数据行。** 关乎一行的方法接收它的键，这防止调用者背着模块修改数据行。
- **让入口拥有 SQL。** 一个返回记录集的[表数据入口](../表数据入口/)与这个模式天然地相配；模块从不构建查询。
- **限定记录集的范围。** 只加载一项操作所需要的数据行（一位客户的未结发票），而不是整张表。
- **视图和查询也可以。** 一个表模块可以包裹一次连接查询或一个数据库视图的结果，而不仅仅是一张物理表。
- **追踪变更。** 只写回被修改过的数据行。许多记录集库会为你追踪行的状态；示例手工展示了这个思路。

## 已知应用

- Microsoft 的 ADO.NET `DataSet` 和 `DataTable` 就是围绕这种风格设计的，而 Fowler 的 PoEAA 使用 .NET 来说明它。
- 用 Visual Basic、Delphi 和 Windows Forms 构建的数据绑定的桌面应用程序，通常在记录集之上按表来组织逻辑。
- 建立在数据框（例如 pandas）之上的以数据为中心的代码，最终常常会为每一个类似表的数据框设置一个模块，应用的是同样的思想。

## 相关模式

- [事务脚本](../事务脚本/)：按操作、而不是按表来组织逻辑；更简单，结构更少。
- [领域模型](../领域模型/)：按对象来组织逻辑，每一行或每一个概念一个对象；更丰富，也更昂贵。
- [记录集](../记录集/)：表模块所操作的内存中的表格数据。
- [表数据入口](../表数据入口/)：通常的数据来源，为一张表加载和保存记录集。
- [行数据入口](../行数据入口/)：每一行一个对象；在这里不太合适，因为模块想要的是整个集合。
- [服务层](../服务层/)：协调好几个模块，并定义事务边界。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，第 2 章和第 9 章。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Table Module”，PoEAA 目录。<https://martinfowler.com/eaaCatalog/tableModule.html>
- Martin Fowler，“Record Set”，PoEAA 目录。<https://martinfowler.com/eaaCatalog/recordSet.html>
- Microsoft，“ADO.NET DataSets”，.NET Framework 文档。<https://learn.microsoft.com/en-us/dotnet/framework/data/adonet/ado-net-datasets>
- Microsoft，“DataTable Class”，.NET API 参考。<https://learn.microsoft.com/en-us/dotnet/api/system.data.datatable>
- Dino Esposito 和 Andrea Saltarello，*Microsoft .NET: Architecting Applications for the Enterprise*，第 2 版，Microsoft Press，2014 年。
- Wikipedia，“Table (database)”。<https://en.wikipedia.org/wiki/Table_(database)>
