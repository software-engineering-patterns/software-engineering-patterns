---
title: 类表继承
slug: 类表继承
category: enterprise-application
kind: pattern
summary: 把一个继承层次结构映射到关系数据表，每个类一张表，每张表只持有该类所声明的字段，并通过一个共享的主键连接起来。
aliases:
  - 每类型一张表
  - 连接表继承
  - 多表继承
  - Table per Type
  - Joined Table Inheritance
  - Multi-Table Inheritance
tags:
  - object-relational-mapping
  - persistence
  - inheritance
  - database-design
related:
  - 单表继承
  - 具体表继承
  - 数据映射器
  - 标识字段
  - 外键映射
  - 元数据映射
  - 延迟加载
---
# 类表继承

## 概要

类表继承通过给每一个类（无论是抽象的还是具体的）一张它自己的数据表，把一个继承层次结构存储在关系数据库中。每一张表只持有该类所声明的字段对应的列，而组成一个对象的那些数据行共享同一个主键。加载一个对象意味着沿着它的继承链连接各张数据表，这让模式保持干净和规范化，代价是额外的连接。

## 别名

在 Entity Framework 中称为每类型一张表（Table per Type，TPT），在 Hibernate（`InheritanceType.JOINED`）和 SQLAlchemy 中称为连接表继承（Joined Table Inheritance），在 Django 中称为多表继承（Multi-Table Inheritance）。

## 意图

在一个关系模式中表示一个面向对象的继承层次结构，使数据表与类一一对应，每一个列恰好属于一个类，并且数据库可以在每一个类自己的列上强制执行它的约束。

## 问题

假设你负责一家网上商店的支付部分。每一笔支付都有一个订单、一个金额、一个币种和一个时间戳。一笔银行卡支付还有一个卡组织、卡号后四位和一个授权码。一笔银行转账有一个 IBAN（国际银行账号）、一个汇款附言以及一个结算日期，在钱到账之前它保持为空。在代码中，这是一个教科书式的[继承](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming))层次结构：一个抽象的 `Payment`，下面是 `CardPayment` 和 `BankTransferPayment`。

关系数据库没有继承，所以你必须选择一种形态。如果你把一切都放进一张宽表（单表继承），每一个银行转账数据行都会带着三个空的银行卡列，反之亦然。你无法声明 `authorization_code NOT NULL`，因为转账没有授权码，所以数据库不再保护你，而这条规则被移入了应用代码。直接查询数据仓库的财务团队，必须了解对于哪一个 `kind` 值，哪些列是有意义的。

如果你给每一个具体类一张它自己的完整数据表（具体表继承），共享的列就会被重复，而“订单 1042 的所有支付”就变成了跨越多张表的一次 `UNION`。一张想要一个指向“任何支付”的外键的退款表，没有任何东西可以指向。

你希望共享的事实只存储一次，子类的事实带着真正的约束被存储，并且每一笔支付的身份都住在单一的地方。这正是这个模式所填补的空白，也是[对象关系阻抗失配](https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch)的经典面貌之一。

## 背景与制约因素

- **模式本身应当是可以理解的。** 分析师、报表工具和其他服务会直接读取数据表。对一半数据行毫无意义的列会让他们感到困惑。
- **数据库应当强制执行不变式。** `NOT NULL`、`CHECK` 和外键约束是廉价的、可靠的，并且能在任何一个应用程序的缺陷中幸存下来。
- **跨越整个层次结构的查询很常见。** “这个订单的已付总额”或者“昨天的所有支付”不应当需要知道每一个子类。
- **其他数据表需要引用基类型。** 退款、争议和账目条目指向的是“一笔支付”，而不是特指一笔银行卡支付。
- **连接是有代价的。** 层次结构的每一层都会给加载增加一次连接，并且每个对象都需要一次多表插入。
- **层次结构会变化。** 增加一种钱包支付类型，或者把一个字段上移到超类，不应当需要重写不相关的数据表。

## 解决方案

为层次结构中的每一个类创建一张数据表。根数据表持有根类的字段以及主键。每一张子类数据表只持有该子类所添加的字段，而它的主键同时也是一个指向其父数据表主键的外键。因此，一个对象分布在其继承路径上每一张数据表中的一行里，而所有这些数据行共享同一个键值。

要加载一个对象，你从根数据表向下进行连接。要知道该构建哪一个子类，你要么在根数据表中存储一个类型代码，要么用外连接探查子类数据表，看看哪一张有对应的数据行。类型代码更便宜也更明确；探查避免了冗余的数据，但会随着每一个子类的增加而变得更加昂贵。

参与者有：

- **根数据表**：任何类型的每一个对象一行。它拥有身份（参见[标识字段](../标识字段/)）和共享的字段，并且是其他数据表所引用的对象。
- **子类数据表**：根之下的每一个类一张，每一张都以根的标识符为键，只持有该类自己的字段，并带有完整的约束。
- **类型鉴别器**（可选，但很常见）：根数据表中命名具体类的一个列。
- **映射器**：通常是一个[数据映射器](../数据映射器/)，它在一个事务中写入各个数据行，在读取时组装连接，并实例化正确的类。

## 结构

```mermaid
erDiagram
    payments ||--o| card_payments : "extended by"
    payments ||--o| bank_transfer_payments : "extended by"
    payments ||--o{ refunds : "refunded by"
    payments {
        uuid id PK
        uuid order_id
        int amount_cents
        char currency
        timestamptz created_at
        text kind
    }
    card_payments {
        uuid payment_id PK, FK
        text network
        char last4
        text authorization_code
    }
    bank_transfer_payments {
        uuid payment_id PK, FK
        text iban
        text reference
        timestamptz settled_at
    }
    refunds {
        uuid id PK
        uuid payment_id FK
        int amount_cents
    }
```

每一笔支付在 `payments` 中恰好有一行。一笔银行卡支付在 `card_payments` 中还有一行，带着同样的键；一笔银行转账在 `bank_transfer_payments` 中还有一行。`refunds` 数据表引用 `payments`，所以一笔退款可以用一个真正的外键指向任何一种支付。每一张子类数据表在领域有此要求的地方把它自己的列声明为 `NOT NULL`，而 `settled_at` 之所以可空，仅仅是因为一笔尚未结算的转账确实没有结算日期。

## 示例

PostgreSQL 中的模式：

```sql
CREATE TABLE payments (
  id           uuid PRIMARY KEY,
  order_id     uuid NOT NULL,
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  currency     char(3) NOT NULL,
  created_at   timestamptz NOT NULL,
  kind         text NOT NULL CHECK (kind IN ('card', 'bank_transfer'))
);

CREATE TABLE card_payments (
  payment_id         uuid PRIMARY KEY REFERENCES payments (id) ON DELETE CASCADE,
  network            text NOT NULL,
  last4              char(4) NOT NULL,
  authorization_code text NOT NULL
);

CREATE TABLE bank_transfer_payments (
  payment_id uuid PRIMARY KEY REFERENCES payments (id) ON DELETE CASCADE,
  iban       text NOT NULL,
  reference  text NOT NULL,
  settled_at timestamptz
);
```

领域类对数据表一无所知：

```typescript
export type PaymentKind = "card" | "bank_transfer";
export type CardNetwork = "visa" | "mastercard" | "amex";

export interface PaymentBase {
  id: string;
  orderId: string;
  amountCents: number;
  currency: string;
  createdAt: Date;
}

export abstract class Payment {
  abstract readonly kind: PaymentKind;
  constructor(readonly base: PaymentBase) {}
  get id(): string {
    return this.base.id;
  }
}

export class CardPayment extends Payment {
  readonly kind = "card";
  constructor(
    base: PaymentBase,
    readonly network: CardNetwork,
    readonly last4: string,
    readonly authorizationCode: string,
  ) {
    super(base);
  }
}

export class BankTransferPayment extends Payment {
  readonly kind = "bank_transfer";
  constructor(
    base: PaymentBase,
    readonly iban: string,
    readonly reference: string,
    readonly settledAt: Date | null,
  ) {
    super(base);
  }
}
```

映射器拥有数据表。它在一个事务中为每一张表写入一行，用左连接进行多态读取，并用一个只触及所需数据表的内连接来读取单个子类。

```typescript
export interface Sql {
  query<Row>(text: string, params?: readonly unknown[]): Promise<Row[]>;
  transaction<T>(work: (tx: Sql) => Promise<T>): Promise<T>;
}

interface PaymentRow {
  id: string;
  order_id: string;
  amount_cents: number;
  currency: string;
  created_at: Date;
  kind: PaymentKind;
  network: CardNetwork | null;
  last4: string | null;
  authorization_code: string | null;
  iban: string | null;
  reference: string | null;
  settled_at: Date | null;
}

const SELECT_ANY_PAYMENT = `
  SELECT p.id, p.order_id, p.amount_cents, p.currency, p.created_at, p.kind,
         c.network, c.last4, c.authorization_code,
         b.iban, b.reference, b.settled_at
  FROM payments p
  LEFT JOIN card_payments c ON c.payment_id = p.id
  LEFT JOIN bank_transfer_payments b ON b.payment_id = p.id`;

export class PaymentMapper {
  constructor(private readonly db: Sql) {}

  async insert(payment: Payment): Promise<void> {
    const b = payment.base;
    await this.db.transaction(async (tx) => {
      await tx.query(
        `INSERT INTO payments (id, order_id, amount_cents, currency, created_at, kind)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [b.id, b.orderId, b.amountCents, b.currency, b.createdAt, payment.kind],
      );
      if (payment instanceof CardPayment) {
        await tx.query(
          `INSERT INTO card_payments (payment_id, network, last4, authorization_code)
           VALUES ($1, $2, $3, $4)`,
          [b.id, payment.network, payment.last4, payment.authorizationCode],
        );
      } else if (payment instanceof BankTransferPayment) {
        await tx.query(
          `INSERT INTO bank_transfer_payments (payment_id, iban, reference, settled_at)
           VALUES ($1, $2, $3, $4)`,
          [b.id, payment.iban, payment.reference, payment.settledAt],
        );
      }
    });
  }

  async findById(id: string): Promise<Payment | undefined> {
    const [row] = await this.db.query<PaymentRow>(`${SELECT_ANY_PAYMENT} WHERE p.id = $1`, [id]);
    return row ? this.load(row) : undefined;
  }

  async findByOrder(orderId: string): Promise<Payment[]> {
    const rows = await this.db.query<PaymentRow>(
      `${SELECT_ANY_PAYMENT} WHERE p.order_id = $1 ORDER BY p.created_at`,
      [orderId],
    );
    return rows.map((row) => this.load(row));
  }

  // Superclass-only question: no joins at all.
  async totalPaidCents(orderId: string): Promise<number> {
    const [row] = await this.db.query<{ total: string }>(
      "SELECT COALESCE(SUM(amount_cents), 0) AS total FROM payments WHERE order_id = $1",
      [orderId],
    );
    return Number(row?.total ?? 0);
  }

  // Subclass-only question: inner join, only the tables on this path.
  async findUnsettledTransfers(olderThan: Date): Promise<BankTransferPayment[]> {
    const rows = await this.db.query<PaymentRow>(
      `SELECT p.id, p.order_id, p.amount_cents, p.currency, p.created_at, p.kind,
              NULL AS network, NULL AS last4, NULL AS authorization_code,
              b.iban, b.reference, b.settled_at
       FROM bank_transfer_payments b
       JOIN payments p ON p.id = b.payment_id
       WHERE b.settled_at IS NULL AND p.created_at < $1`,
      [olderThan],
    );
    return rows.map((row) => this.load(row) as BankTransferPayment);
  }

  private load(row: PaymentRow): Payment {
    const base: PaymentBase = {
      id: row.id,
      orderId: row.order_id,
      amountCents: row.amount_cents,
      currency: row.currency,
      createdAt: row.created_at,
    };
    switch (row.kind) {
      case "card":
        if (!row.network || !row.last4 || !row.authorization_code) {
          throw new Error(`Payment ${row.id} is missing its card_payments row`);
        }
        return new CardPayment(base, row.network, row.last4, row.authorization_code);
      case "bank_transfer":
        if (!row.iban || !row.reference) {
          throw new Error(`Payment ${row.id} is missing its bank_transfer_payments row`);
        }
        return new BankTransferPayment(base, row.iban, row.reference, row.settled_at);
      default: {
        const unknownKind: never = row.kind;
        throw new Error(`Unknown payment kind: ${String(unknownKind)}`);
      }
    }
  }
}
```

使用它看起来就像使用任何其他映射器一样；调用者永远看不到那些连接：

```typescript
const payments = new PaymentMapper(db);

await payments.insert(
  new CardPayment(
    { id: crypto.randomUUID(), orderId, amountCents: 4_999, currency: "USD", createdAt: new Date() },
    "visa",
    "4242",
    "A1B2C3",
  ),
);

const history = await payments.findByOrder(orderId);
for (const p of history) {
  console.log(p.kind, p.base.amountCents);
}

const stale = await payments.findUnsettledTransfers(new Date(Date.now() - 3 * 86_400_000));
console.log(`${stale.length} transfers have not settled in three days`);
```

注意 `load` 中的防御性检查。在根数据表中有一个类型代码的情况下，一个缺失的子类数据行是一个数据完整性缺陷，而大声地失败要好过构建一个半空的对象。

## 何时使用

- 子类有着大不相同的字段，而单张宽表的列大部分会是空的。
- 你希望数据库在特定于子类的字段上强制执行 `NOT NULL`、`CHECK` 和外键约束。
- 其他数据表需要一个指向基类型的外键（退款指向任何支付、评论指向任何文档、发票指向任何参与方）。
- 你的应用程序之外的人和工具会直接读取模式，而每个类一张表的布局是最容易解释的。
- 查询大多针对的要么是跨越所有类型的基类字段，要么是某一个特定的子类，而这种布局对这两者都服务得很好。
- 层次结构很可能会增长：一个新的子类就是一张新的数据表和映射器中的一个新分支，而无需修改现有的数据表。

## 何时不使用

- 层次结构很浅，而每一个子类只添加一两个字段。[单表继承](../单表继承/)更简单也更快，而那些空列只是很小的代价。
- 热点路径以多态的方式加载完整的对象，而层次结构很深。每一层都是另一次连接，而针对许多子类的左连接扇出会变得很慢。
- 你几乎从不跨越层次结构进行查询，也没有任何东西引用基类型。[具体表继承](../具体表继承/)给每一个类一张自给自足的数据表，并完全避免了连接。
- 写入吞吐量至关重要。每一次插入都要在一个事务中触及每一层的一张数据表，并在根数据表的索引上产生争用。
- 这个“层次结构”实际上是行为上的变化，而不是数据上的变化。用[策略模式](../策略模式/)或者一张表上的一个类型代码来对它进行建模，而不是在模式中使用继承。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 规范化：每一个列属于一个类，并且对每一行都有意义 | 加载一个完整的对象需要层次结构的每一层一次连接 |
| 子类的列可以是 `NOT NULL`，并带有真正的约束 | 多态加载需要对每一张子类数据表进行外连接，或者进行第二次查询 |
| 其他数据表可以用一个真正的外键引用根 | 插入和删除会触及好几张数据表，并且需要一个事务 |
| 模式映射了类模型，所以易于阅读和解释 | 根数据表成为写入和锁的一个热点 |
| 增加一个子类只是增加一张数据表，而不修改其他数据表 | 在层次结构中上移或下移一个字段，意味着要在数据表之间迁移数据 |
| 针对基类字段的查询（“所有支付的总和”）不需要连接 | 临时的报表查询必须知道要连接哪些数据表 |

核心矛盾在于模式的清晰性与读取的代价之间。类表继承给了你一棵继承树最干净、约束最完整的关系模型，而它为此在每一次多态读取时都要付出连接的代价。当层次结构很浅，并且大多数读取要么是“只有基类字段”、要么是“一个已知的子类”时，连接是廉价的，而清晰性的价值很高。当大多数读取都在加载深层对象的混合集合时，连接就会占据主导地位，而另外两种继承模式之一通常会更合适。许多团队会把它们混合使用：在层次结构顶部、引用很重要的地方使用类表继承，而对一簇小型的叶子类使用单表继承。

## 实现要点

- **在根数据表中存储一个鉴别器。** 用外连接探查子类数据表是可行的，但一个 `kind` 列让类型变得明确，让你无需扫描每一张子类数据表就能构建正确的对象，并且对手工进行查询的人也有帮助。增加一个 `CHECK` 约束，使它不会偏离。
- **有意识地用一次或两次查询来加载。** 一次带有指向每一个子类的左连接的查询很简单，但会随着每一个子类的增加而变宽。另一种方式是先读取根数据行，按 `kind` 分组，然后为每一种类型用一次查询获取各个子类的数据行。在真实的数据上测量这两种方式。
- **每一次写入都使用一个事务。** 一个对象是好几行数据；在两次插入之间发生崩溃会留下一个孤立的根数据行。从子类到根的 `ON DELETE CASCADE` 让从根开始的删除成为原子的。
- **在应用程序中或根数据表中生成身份。** 在代码中创建的 UUID（[通用唯一标识符](https://en.wikipedia.org/wiki/Universally_unique_identifier)）可以避免在插入子类数据行之前为了得知根数据行的键而进行一次往返。
- **为你会按其查询的外键建立索引。** 子类的主键已经有索引了；像根上的 `order_id` 这样的列需要它们自己的索引。
- **留意类型的变化。** 改变一个对象的类（一笔待处理的支付变成一笔银行卡支付）意味着要在一个事务中删除一个子类数据行、插入另一个，并更新鉴别器。
- **为读者考虑使用视图。** 为每一个具体类创建一个连接其继承链的数据库视图，可以在不放弃规范化存储的情况下，给分析师一张扁平的表。
- **针对一个真实的数据库测试映射器。** 有意思的缺陷是约束违反、缺失的子类数据行以及连接错误，而一个内存中的伪造实现无法重现它们。

## 已知应用

- Hibernate 和 Jakarta Persistence API 以 `@Inheritance(strategy = InheritanceType.JOINED)` 的形式支持这种映射。
- 从 EF Core 5.0 开始，Entity Framework Core 以每类型一张表（TPT）策略的形式支持它，并且它的文档讨论了它相对于每层次结构一张表的性能代价。
- Django 称之为多表继承：继承一个具体模型会创建一张新的数据表，带有一个指向父数据表的一对一链接。
- SQLAlchemy 以连接表继承的形式支持它，并提供了预先或按需加载子类列的选项。

## 相关模式

- [单表继承](../单表继承/)：整个层次结构位于一张带有一个类型列的表中；更少的连接，更多的空列，更弱的约束。
- [具体表继承](../具体表继承/)：每个具体类一张完整的数据表；读取单个类时不需要连接，但没有一张可以引用或跨越其进行查询的共享数据表。
- [数据映射器](../数据映射器/)：通常实现这个模式的那一层，让领域类对数据表布局一无所知。
- [标识字段](../标识字段/)：把一个对象在各张数据表中的数据行联系在一起的共享键。
- [外键映射](../外键映射/)：其他对象如何通过根数据表来引用基类型。
- [元数据映射](../元数据映射/)：ORM 如何让你用注解或配置来声明这种策略，而不是手工编写连接。
- [延迟加载](../延迟加载/)：一种把子类列的加载推迟到需要它们时的方式。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。最初的目录条目，带有与单表继承和具体表继承的比较。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Class Table Inheritance”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/classTableInheritance.html>
- Scott W. Ambler，“Mapping Objects to Relational Databases: O/R Mapping In Detail”，agiledata.org。比较了各种继承映射策略。<http://www.agiledata.org/essays/mappingObjects.html>
- Microsoft，“Inheritance”，Entity Framework Core 文档。讲解了 TPH、TPT 和 TPC 映射及其性能。<https://learn.microsoft.com/en-us/ef/core/modeling/inheritance>
- Hibernate ORM 用户指南，“Inheritance”一节。<https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- Django 文档，“Models: Multi-table inheritance”。<https://docs.djangoproject.com/en/stable/topics/db/models/>
- SQLAlchemy 文档，“Mapping Class Inheritance Hierarchies”。<https://docs.sqlalchemy.org/en/20/orm/inheritance.html>
- Wikipedia，“Object-relational impedance mismatch”。<https://en.wikipedia.org/wiki/Object%E2%80%93relational_impedance_mismatch>
