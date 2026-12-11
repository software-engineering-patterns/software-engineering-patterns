---
title: 单表继承
slug: 单表继承
category: enterprise-application
kind: pattern
summary: 把一个继承层次结构中的每一个类都存储在一张数据表中，为每一个类的每一个字段设置一个列，并用一个类型列说明一行数据持有的是哪个类。
aliases:
  - 每层次结构一张表
  - Table per Hierarchy
  - TPH
tags:
  - object-relational-mapping
  - persistence
  - inheritance
  - relational-databases
related:
  - 类表继承
  - 具体表继承
  - 数据映射器
  - 活动记录
  - 标识字段
  - 以子类取代类型码
  - 单表设计
  - 嵌入值
---
# 单表继承

## 概要

单表继承把一整个类层次结构映射到一张数据表。这张表为层次结构中每一个类的每一个字段都设置了一个列，外加一个类型列（常常被称为鉴别器），记录每一行代表的是哪个具体类。加载一行数据意味着读取类型，实例化相应的子类，并忽略那些不适用于它的列。

## 别名

每层次结构一张表（table per hierarchy，TPH），这是 Entity Framework Core 所使用的名字。Java Persistence API 称之为 `InheritanceType.SINGLE_TABLE`，而 Rails 称之为 STI。

## 意图

在一个关系数据库中表示[继承](https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming))，而不需要连接，也不需要联合，使多态的查询和加载像一次单表查询一样快速而简单。

## 问题

一个计费系统允许客户保存好几种支付方式。共有三种：银行卡（品牌、卡号后四位、到期月份和年份）、银行账户（银行名称、账号后四位、路由号码）以及数字钱包（提供商和账户电子邮件）。领域模型是一个自然的层次结构：一个带有 ID、客户、昵称和默认标志的抽象 `PaymentMethod`，以及三个添加了它们自己的字段和行为的子类（一张银行卡可能会过期，一个银行账户需要验证，一个钱包两者都不需要）。

关系数据库没有继承。然而最常见的查询是多态的：“给我看客户 81 的所有支付方式，默认的那个排在最前面”。你所选择的任何映射都必须能够快速地回答这个问题，必须让你可以在下个季度增加第四种，并且必须让发票可以持有一个指向“一种支付方式”的外键，而不必关心它是哪一种。

有三种经典的答案。你可以给每一个类一张它自己的数据表并把它们连接起来（[类表继承](../类表继承/)），给每一个具体类一张完整的数据表并把它们联合起来（[具体表继承](../具体表继承/)），或者把一切都放在一张表中。这个条目讲的是第三种。

## 背景与制约因素

- **多态查询很频繁。** 列出一位客户的所有支付方式，不应当需要跨越三张表的一次连接或一次联合。
- **外键以基类型为目标。** 发票引用的是“一种支付方式”，所以被引用的键应当住在一个地方。
- **子类在少数几个字段上有所不同。** 大多数列是共享的；每一个子类只添加少数几个。
- **层次结构会演进。** 在层次结构中上移或下移一个字段，或者增加一个子类，不应当需要重构好几张数据表。
- **数据库仍然应当守护数据。** 一个没有到期日期的银行卡数据行是一个缺陷，尽管银行账户数据行从来都没有到期日期。
- **宽而稀疏的数据行浪费空间和注意力。** 每一行都为其他每一个子类携带着值为 null 的列。

## 解决方案

为整个层次结构创建一张数据表。给它：

- 基类的列（`id`、`customer_id`、`nickname`、`is_default`）；
- 每一个子类的列，在数据表层面全都是可空的（`card_brand`、`card_last4`、`bank_name`、`wallet_provider`，等等）；
- 一个类型列，它的值标识出具体类（`'card'`、`'bank_account'`、`'wallet'`）。

映射器在插入时写入类型代码和具体类的字段，让其他子类的列保持为 null。在加载时，它读取类型代码，并分派给正确的子类构造函数。一个多态查询就是一条普通的 `SELECT`；针对一个子类的查询则加上 `WHERE type = 'card'`。

因为数据表层面的 `NOT NULL` 无法表达“只对银行卡是必需的”，所以要用以类型列为依据的检查约束来恢复完整性。这把“一切皆可空”这一弱点的大部分，变成了一条由数据库强制执行的模式规则。

参与者：

- **层次结构**：一个抽象基类及其具体子类。
- **数据表**，带有基类列、子类列以及类型列。
- **映射器**（或者每个类一个、共享一个基础[数据映射器](../数据映射器/)的映射器），它写入类型代码，并在加载时根据它进行分派。

## 结构

```mermaid
classDiagram
  class PaymentMethod {
    <<abstract>>
    +id
    +customerId
    +nickname
    +isDefault
  }
  class Card {
    +brand
    +last4
    +expMonth
    +expYear
  }
  class BankAccount {
    +bankName
    +last4
    +routingNumber
  }
  class Wallet {
    +provider
    +email
  }
  PaymentMethod <|-- Card
  PaymentMethod <|-- BankAccount
  PaymentMethod <|-- Wallet
  class payment_methods {
    <<table>>
    id, customer_id, nickname, is_default
    type
    card_brand, card_last4, card_exp_month, card_exp_year
    bank_name, bank_last4, bank_routing_number
    wallet_provider, wallet_email
  }
  PaymentMethod ..> payment_methods : all rows
```

四个类，一张表。每一行填充基类的列以及一个子类的那一组列；`type` 的值说明是哪一组。给子类的列加上前缀（`card_`、`bank_`），可以在两个子类有同名字段（例如 `last4`）时避免冲突。

## 示例

类型代码通过一个注册表对象映射到一个构造函数，所以增加一个子类意味着增加一个条目。每一个子类都知道如何写入它自己的列。

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

type PaymentMethodRow = {
  id: string;
  customer_id: string;
  nickname: string;
  is_default: boolean;
  type: "card" | "bank_account" | "wallet";
  card_brand: string | null;
  card_last4: string | null;
  card_exp_month: number | null;
  card_exp_year: number | null;
  bank_name: string | null;
  bank_last4: string | null;
  bank_routing_number: string | null;
  wallet_provider: string | null;
  wallet_email: string | null;
};

type Base = Pick<PaymentMethodRow, "id" | "customer_id" | "nickname" | "is_default">;
type Columns = Partial<Omit<PaymentMethodRow, keyof Base>>;

abstract class PaymentMethod {
  constructor(
    readonly id: string,
    readonly customerId: string,
    public nickname: string,
    public isDefault: boolean,
  ) {}
  abstract readonly type: PaymentMethodRow["type"];
  abstract isUsable(today: Date): boolean;
  abstract label(): string;
  abstract columns(): Columns;
}

class Card extends PaymentMethod {
  readonly type = "card";
  constructor(base: Base, readonly brand: string, readonly last4: string, readonly expMonth: number, readonly expYear: number) {
    super(base.id, base.customer_id, base.nickname, base.is_default);
  }
  isUsable(today: Date): boolean {
    const y = today.getUTCFullYear();
    const m = today.getUTCMonth() + 1;
    return this.expYear > y || (this.expYear === y && this.expMonth >= m);
  }
  label(): string {
    return `${this.brand} ending ${this.last4}`;
  }
  columns(): Columns {
    return { card_brand: this.brand, card_last4: this.last4, card_exp_month: this.expMonth, card_exp_year: this.expYear };
  }
}

class BankAccount extends PaymentMethod {
  readonly type = "bank_account";
  constructor(base: Base, readonly bankName: string, readonly last4: string, readonly routingNumber: string) {
    super(base.id, base.customer_id, base.nickname, base.is_default);
  }
  isUsable(): boolean {
    return true;
  }
  label(): string {
    return `${this.bankName} account ending ${this.last4}`;
  }
  columns(): Columns {
    return { bank_name: this.bankName, bank_last4: this.last4, bank_routing_number: this.routingNumber };
  }
}

class Wallet extends PaymentMethod {
  readonly type = "wallet";
  constructor(base: Base, readonly provider: string, readonly email: string) {
    super(base.id, base.customer_id, base.nickname, base.is_default);
  }
  isUsable(): boolean {
    return true;
  }
  label(): string {
    return `${this.provider} (${this.email})`;
  }
  columns(): Columns {
    return { wallet_provider: this.provider, wallet_email: this.email };
  }
}

// The discriminator registry: one entry per concrete class.
const loaders: { [K in PaymentMethodRow["type"]]: (r: PaymentMethodRow) => PaymentMethod } = {
  card: (r) => new Card(r, r.card_brand!, r.card_last4!, r.card_exp_month!, r.card_exp_year!),
  bank_account: (r) => new BankAccount(r, r.bank_name!, r.bank_last4!, r.bank_routing_number!),
  wallet: (r) => new Wallet(r, r.wallet_provider!, r.wallet_email!),
};

const SUBCLASS_COLUMNS = [
  "card_brand", "card_last4", "card_exp_month", "card_exp_year",
  "bank_name", "bank_last4", "bank_routing_number",
  "wallet_provider", "wallet_email",
] as const;

class PaymentMethodMapper {
  constructor(private readonly db: Sql) {}

  // Polymorphic query: one table, no joins, no unions.
  async findForCustomer(customerId: string): Promise<PaymentMethod[]> {
    const rows = await this.db.query<PaymentMethodRow>(
      "SELECT * FROM payment_methods WHERE customer_id = $1 ORDER BY is_default DESC, nickname",
      [customerId],
    );
    return rows.map((r) => loaders[r.type](r));
  }

  // Subclass query: same table, filtered by the type column.
  async findCardsExpiringBy(year: number, month: number): Promise<Card[]> {
    const rows = await this.db.query<PaymentMethodRow>(
      `SELECT * FROM payment_methods
        WHERE type = 'card' AND (card_exp_year, card_exp_month) <= ($1, $2)`,
      [year, month],
    );
    return rows.map((r) => loaders.card(r) as Card);
  }

  async insert(pm: PaymentMethod): Promise<void> {
    const own = pm.columns();
    // Write every subclass column, null where it does not apply to this type.
    const values = SUBCLASS_COLUMNS.map((c) => own[c] ?? null);
    const placeholders = SUBCLASS_COLUMNS.map((_, i) => `$${i + 6}`).join(", ");
    await this.db.query(
      `INSERT INTO payment_methods (id, customer_id, nickname, is_default, type, ${SUBCLASS_COLUMNS.join(", ")})
       VALUES ($1, $2, $3, $4, $5, ${placeholders})`,
      [pm.id, pm.customerId, pm.nickname, pm.isDefault, pm.type, ...values],
    );
  }
}

// Usage: pick the payment method to charge for a renewal.
export async function chooseRenewalMethod(db: Sql, customerId: string, today = new Date()): Promise<string> {
  const methods = await new PaymentMethodMapper(db).findForCustomer(customerId);
  const usable = methods.filter((m) => m.isUsable(today)); // polymorphic behavior
  if (usable.length === 0) throw new Error("no usable payment method on file");
  return usable[0].label();
}
```

模式承载了可空列所失去的完整性：

```sql
ALTER TABLE payment_methods ADD CONSTRAINT payment_method_shape CHECK (
  (type = 'card' AND card_brand IS NOT NULL AND card_last4 IS NOT NULL
     AND card_exp_month BETWEEN 1 AND 12 AND card_exp_year IS NOT NULL)
  OR (type = 'bank_account' AND bank_name IS NOT NULL AND bank_last4 IS NOT NULL
     AND bank_routing_number IS NOT NULL)
  OR (type = 'wallet' AND wallet_provider IS NOT NULL AND wallet_email IS NOT NULL)
);
```

加载器中的非空断言（`!`）正是由这个约束来担保的：数据库保证了一个 `card` 数据行拥有它的银行卡列。没有这个约束的话，那些断言就只是一厢情愿而已。

## 何时使用

- 层次结构很浅，并且每一个子类只添加少数几个字段，所以数据表不会变得宽得离谱。
- 多态查询（“所有支付方式”、“所有账户”）占主导地位，而你希望它们是单表读取。
- 其他数据表需要一个指向基类型的外键，而你希望这个键指向单张数据表。
- 层次结构经常变化（字段在类之间移动、新的子类），而你希望这些变化只是增加列，而不是重构数据表。
- 你使用一个诸如 Rails 之类的[活动记录](../活动记录/)框架，在那里单表继承是内置的、久经考验的路径。

## 何时不使用

- 子类有许多自己的字段，所以数据行大部分会是 null，而数据表会携带几十个与任何一行都无关的列。[类表继承](../类表继承/)把它们规范化为每个类一张表。
- 子类几乎总是被单独查询，很少被放在一起查询。[具体表继承](../具体表继承/)给每一个子类一张干净的、带有完整约束的数据表。
- 你的数据库无法表达按类型的检查约束，而数据又很重要。没有形态检查的可空列会招致损坏的数据行。
- 不同的子类有着非常不同的写入量或保留规则。一张表会把同一种存储、索引和分区策略强加给它们所有。
- 你在设计一个出于访问模式的原因而把许多实体类型存储在一张表中的 NoSQL 键值模式。那是[单表设计](../单表设计/)，一种名字相似、但不同的技术。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 一张表：加载一个对象不需要连接，多态查询不需要联合。 | 子类的列必须是可空的，所以普通的 `NOT NULL` 无法保护它们。 |
| 指向基类型的外键指向一张表。 | 数据行宽而稀疏，浪费了一些空间，并让数据表更难阅读。 |
| 在层次结构内部移动字段，不需要在数据表之间进行数据迁移。 | 所有的子类共享一组索引、锁和存储设置。 |
| 实现起来以及用 SQL 调试起来最简单的映射。 | 必须用前缀来避免子类之间的列名冲突。 |
| 大多数 ORM 都开箱即用地支持它。 | 数据表只会增长；除非你进行清理，否则删除一个子类会留下它的列。 |

核心矛盾在于速度和简单性与模式的精确性之间。单表继承让每一次读取都是一次单表读取，并让映射器保持简单，而作为回报，它放弃了数据库以直截了当的方式说出“这个列是必需的”的能力。按类型的检查约束恢复了这种精确性的大部分。当层次结构变得很深，或者子类分化到每一行的大部分都是 null 时，这种交换就会反转，而一个多表映射就变得值得付出它的连接代价了。

## 实现要点

- **谨慎地选择类型代码。** 存储稳定的代码（`card`），而不是类名（`CardPaymentMethod`）。Rails 默认存储类名，这让重命名一个类变成了一次数据迁移。
- **把类型列与它常见的伙伴列一起建立索引。** 一个诸如 `(type, card_exp_year, card_exp_month)` 的复合索引，或者一个 `WHERE type = 'card'` 上的部分索引，能很好地服务于子类查询。
- **编写按类型的检查约束。** 它们是对抗损坏数据行的主要防线；如果层次结构很大，就从映射元数据中生成它们。
- **显式地处理未知的类型代码。** 一个遇到了它不认识的代码（比如来自一次更新的部署）的加载器，应当以一个清晰的错误失败，而不是实例化基类。
- **在需要时混合使用策略。** 有些 ORM 允许一个层次结构为大多数子类使用单张表，而为一个字段繁多的子类使用一张辅助表。
- **是从一个类型代码字段过来的吗？** 如果数据表已经有了一个 `type` 列，而代码中充满了针对它的 switch 语句，就在内存中[以子类取代类型码](../以子类取代类型码/)，并在磁盘上保留这种映射。

## 已知应用

- 当一个模型的数据表有一个 `type` 列时，Ruby on Rails 的 Active Record 会自动使用单表继承。
- Java Persistence API 支持带有 `@DiscriminatorColumn` 的 `@Inheritance(strategy = InheritanceType.SINGLE_TABLE)`；它是默认策略，并由 Hibernate 和 EclipseLink 实现。
- Entity Framework Core 默认使用每层次结构一张表来映射层次结构，并使用一个 `Discriminator` 列。
- 面向 PHP 的 Doctrine ORM 提供了带有一个鉴别器映射表的单表继承。

## 相关模式

- [类表继承](../类表继承/)：每个类一张表，在加载时进行连接；规范化，但对于多态读取更慢。
- [具体表继承](../具体表继承/)：每个具体类一张表，在多态读取时进行联合；没有 null，但基类的列是重复的。
- [数据映射器](../数据映射器/)：映射器根据类型代码进行分派，以构建正确的子类。
- [活动记录](../活动记录/)：建立在它之上的框架通常使用这种映射来处理继承。
- [标识字段](../标识字段/)：层次结构共享一个键空间，因为所有的数据行都住在一张表中。
- [以子类取代类型码](../以子类取代类型码/)：常常与这种映射配对的内存中的重构手法。
- [单表设计](../单表设计/)：一种与它同名、但目的不同的 NoSQL 建模技术。
- [嵌入值](../嵌入值/)：另一种把结构化数据放进一行的方式，针对的是值而不是子类。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。这个模式的出处，与类表继承和具体表继承并列。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Single Table Inheritance”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/singleTableInheritance.html>
- Scott W. Ambler，“Mapping Objects to Relational Databases: O/R Mapping In Detail”，Agile Data。比较了各种继承映射策略。<http://www.agiledata.org/essays/mappingObjects.html>
- Microsoft，“Inheritance”，Entity Framework Core 文档。<https://learn.microsoft.com/en-us/ef/core/modeling/inheritance>
- Ruby on Rails API，“ActiveRecord::Inheritance”。<https://api.rubyonrails.org/classes/ActiveRecord/Inheritance.html>
- Hibernate ORM 用户指南，“Inheritance”。<https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
- Christian Bauer、Gavin King 和 Gary Gregory，*Java Persistence with Hibernate*，第 2 版，Manning，2015 年。<https://www.manning.com/books/java-persistence-with-hibernate-second-edition>
- Wikipedia，“Single Table Inheritance”。<https://en.wikipedia.org/wiki/Single_Table_Inheritance>
