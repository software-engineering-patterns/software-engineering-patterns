---
title: 行数据入口
slug: 行数据入口
category: enterprise-application
kind: pattern
summary: 把每一条数据库数据行表示为一个对象，它的字段映射数据行的列，并且它知道如何插入、更新和删除自己，查找方法则放在一个单独的类上。
aliases: []
tags:
  - poeaa
  - data-source
  - persistence
  - sql
related:
  - 表数据入口
  - 活动记录
  - 数据映射器
  - 事务脚本
  - 标识映射
  - 网关
  - 领域模型
---
# 行数据入口

## 概要

行数据入口是一个恰好代表一张数据库表中一条[数据行](https://en.wikipedia.org/wiki/Row_%28database%29)的对象。它的字段映射数据行的列，并且它有用来 `insert`、`update` 和 `delete` 自己的方法。查找数据行则是一个单独的查找器类的工作，它返回入口对象。入口不持有任何业务逻辑：它是一条记录的一个带类型的、对象形态的句柄，使它上方的代码可以使用 `member.email` 而不是 `row["email"]`，并且永远不必编写 SQL。

## 意图

给每一条记录一个隐藏了 SQL 和列映射的对象接口，使过程式的代码可以自然地加载、修改和保存单独的数据行，同时让数据访问与业务逻辑保持分离。

## 问题

你在维护一个连锁健身房的会员系统，它是以[事务脚本](../事务脚本/)的形式编写的。大多数操作一次只处理一条记录：冻结一个会籍，修改一位会员的主场馆，续签一份合同，更新一个电子邮件地址。每一个脚本都用内联的 SQL 获取一行数据，在一个无类型的结果中摆弄字段，并编写一条列出了它记得要包含的那些列的 `UPDATE` 语句。

代价表现为一些小而恼人的缺陷。一个脚本更新了 `home_club_id`，但它的 `UPDATE` 悄无声息地重置了 `frozen_until`，因为它从一次过时的读取中重写了每一个列。另一个脚本在驱动程序返回 `home_club_id` 时读取的是 `row.homeClubId`，而这个值一直是 `undefined`，直到有客户投诉。每一个脚本都在重复同样的列清单。一个[表数据入口](../表数据入口/)可以把 SQL 集中起来，但脚本是以“这位会员”的方式来思考的，而把一包字段传给 `updateMember(id, fields)`，感觉并不比它所取代的 SQL 好多少。

你希望每一条记录都有一个对象，你可以加载、修改并保存它，而又不必投入一个完整的[领域模型](../领域模型/)。

## 背景与制约因素

- **操作是按记录进行的。** 大多数逻辑加载一行，修改几个字段，然后保存它。
- **类型和命名很重要。** 代码应当看到命名良好的、带类型的字段，而列的转换只做一次。
- **SQL 应当被隔离。** 脚本不应当构建 `INSERT` 和 `UPDATE` 语句。
- **业务逻辑应当远离数据访问。** 把规则混进持久化对象，会让它更难测试，也让任何一侧都更难修改。
- **模式决定了形态。** 对象一对一地映射表；没有一个单独的领域结构需要映射过去。
- **重复加载是一种风险。** 在同一个请求中针对同一行的两个入口，可能会相互覆盖对方的修改。

## 解决方案

为每一张表创建一个入口类，它的每一个实例都代表一行。每一个实例都为每一列设置一个字段，并且已经被转换为应用程序的类型（日期、数字、布尔值），外加 `insert()`、`update()` 和 `delete()`。把定位数据行的查询放在一个单独的查找器类中，它有诸如 `findById` 和 `findByClub` 之类的方法，每一个都返回入口实例。业务规则住在调用者中：事务脚本或一个轻薄的[服务层](../服务层/)。

参与者有：

- **行数据入口**：`MembershipGateway`，每一行一个实例，持有列的值，并持久化自己。
- **查找器**：`MembershipFinder`，无状态的，持有 `SELECT` 语句，并从结果数据行中构建入口。
- **数据库连接**：被注入进来，使调用者可以控制事务。
- **调用者**：加载入口、应用规则并调用 `update()` 的事务脚本。

Fowler 把查找器与入口分离开来，使查找器可以在测试中被替换为内存中的版本，也因为入口类上的静态查找方法会让替换变得很别扭。

它与近邻们的区别：

- [表数据入口](../表数据入口/)：每一张表一个对象，返回普通的数据；行数据入口给你的是每一行一个对象。
- [活动记录](../活动记录/)：同样是每一行一个对象，但上面带有业务逻辑。当你给 `MembershipGateway` 增加 `canFreeze()` 的那一刻，它就变成了一个活动记录。
- [数据映射器](../数据映射器/)：在独立的领域对象与数据库之间移动数据；而行数据入口本身就是数据库的形态。

## 结构

```mermaid
classDiagram
    class MembershipFinder {
      +findById(id) MembershipGateway
      +findByMember(memberId) MembershipGateway[]
    }
    class MembershipGateway {
      +id
      +memberId
      +homeClubId
      +plan
      +status
      +frozenUntil
      +insert()
      +update()
      +delete()
    }
    class FreezeMembershipScript
    FreezeMembershipScript --> MembershipFinder : finds
    FreezeMembershipScript --> MembershipGateway : changes, saves
    MembershipFinder ..> MembershipGateway : creates
    MembershipGateway --> Database
    MembershipFinder --> Database
```

脚本向查找器请求一个入口，按照脚本所拥有的业务规则读取并修改它的字段，然后调用 `update()`。只有查找器和入口知道表名和列名。

## 示例

```typescript
export interface SqlClient {
  query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[]; rowCount: number }>;
}

type MembershipStatus = "active" | "frozen" | "canceled";

interface MembershipRecord {
  id: string;
  member_id: string;
  home_club_id: string;
  plan: string;
  status: MembershipStatus;
  frozen_until: Date | null;
  version: number;
}

export class StaleRowError extends Error {}

export class MembershipGateway {
  id: string;
  memberId: string;
  homeClubId: string;
  plan: string;
  status: MembershipStatus;
  frozenUntil: Date | null;
  private version: number;

  constructor(private readonly db: SqlClient, record: MembershipRecord) {
    this.id = record.id;
    this.memberId = record.member_id;
    this.homeClubId = record.home_club_id;
    this.plan = record.plan;
    this.status = record.status;
    this.frozenUntil = record.frozen_until;
    this.version = record.version;
  }

  async insert(): Promise<void> {
    await this.db.query(
      `INSERT INTO memberships (id, member_id, home_club_id, plan, status, frozen_until, version)
       VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [this.id, this.memberId, this.homeClubId, this.plan, this.status, this.frozenUntil, this.version],
    );
  }

  /** Optimistic check: fails if someone else saved this row since we loaded it. */
  async update(): Promise<void> {
    const { rowCount } = await this.db.query(
      `UPDATE memberships
          SET home_club_id = $2, plan = $3, status = $4, frozen_until = $5, version = version + 1
        WHERE id = $1 AND version = $6`,
      [this.id, this.homeClubId, this.plan, this.status, this.frozenUntil, this.version],
    );
    if (rowCount !== 1) throw new StaleRowError(`Membership ${this.id} was changed by someone else`);
    this.version++;
  }

  async delete(): Promise<void> {
    await this.db.query("DELETE FROM memberships WHERE id = $1", [this.id]);
  }
}

const SELECT = "SELECT id, member_id, home_club_id, plan, status, frozen_until, version FROM memberships";

export class MembershipFinder {
  constructor(private readonly db: SqlClient) {}

  async findById(id: string): Promise<MembershipGateway | null> {
    const { rows } = await this.db.query<MembershipRecord>(`${SELECT} WHERE id = $1`, [id]);
    return rows[0] ? new MembershipGateway(this.db, rows[0]) : null;
  }

  async findActiveByClub(clubId: string): Promise<MembershipGateway[]> {
    const { rows } = await this.db.query<MembershipRecord>(
      `${SELECT} WHERE home_club_id = $1 AND status = 'active' ORDER BY id`,
      [clubId],
    );
    return rows.map((r) => new MembershipGateway(this.db, r));
  }
}
```

业务规则住在使用入口的事务脚本中：

```typescript
export class RuleViolation extends Error {}

const MAX_FREEZE_DAYS = 90;

export async function freezeMembership(
  finder: MembershipFinder,
  membershipId: string,
  until: Date,
  today = new Date(),
): Promise<void> {
  const membership = await finder.findById(membershipId);
  if (!membership) throw new RuleViolation("Membership not found");
  if (membership.status !== "active") throw new RuleViolation(`Cannot freeze a ${membership.status} membership`);

  const days = Math.ceil((until.getTime() - today.getTime()) / 86_400_000);
  if (days < 7 || days > MAX_FREEZE_DAYS) throw new RuleViolation("Freeze must last 7 to 90 days");

  membership.status = "frozen";
  membership.frozenUntil = until;
  await membership.update(); // only this row, only these columns, with a version check
}

export async function closeClub(finder: MembershipFinder, closingClubId: string, newClubId: string): Promise<number> {
  const memberships = await finder.findActiveByClub(closingClubId);
  for (const membership of memberships) {
    membership.homeClubId = newClubId;
    await membership.update();
  }
  return memberships.length;
}
```

现在，脚本读起来就像业务流程一样：找到会籍，检查规则，修改两个字段，保存。入口处理列名、类型转换，以及防止前面所描述的丢失更新缺陷的版本检查。如果你以后把 `freezeMembership` 的规则移到入口本身上，你就会把它变成一个[活动记录](../活动记录/)，当逻辑简单并且是按行的时候，这是合理的下一步。

## 何时使用

- 你的业务逻辑是以[事务脚本](../事务脚本/)的形式编写的，并且大多一次只处理一条记录。
- 你想要带类型的、命名的字段，以及每张表一个统一的列映射和 SQL 之处，并且有每条记录一个对象的感觉。
- 你希望让业务规则远离持久化代码（否则[活动记录](../活动记录/)更简单）。
- 数据库模式与代码思考数据的方式很契合，所以映射它并不是一种负担。
- 你在根据模式生成数据访问代码，并想要一种可预测的、机械的形态。

## 何时不使用

- 你的代码处理的是数据行的集合（总计、分摊、批量更新）；一个返回记录集的[表数据入口](../表数据入口/)更合适。
- 你有一个结构不同于数据表的[领域模型](../领域模型/)。使用一个[数据映射器](../数据映射器/)；在一个领域模型之下使用行入口，意味着要手工编写第二个映射层。
- 每条记录的逻辑很简单，而你乐意把它放在持久化对象上；[活动记录](../活动记录/)可以省掉一个类。
- 对性能敏感的批量操作会加载成千上万个对象，只是为了发出成千上万次单行更新；改为编写一条基于集合的 `UPDATE`。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 每条记录一个对象的接口，带有类型化的、命名的字段 | 映射了模式，所以模式的变化会波及调用者 |
| 每张表的 SQL 和列映射都被隔离起来 | 即使你只需要一个列，也会加载整行 |
| 让业务逻辑与持久化保持分离 | 每张表有两个类（入口和查找器）需要维护 |
| 很容易从数据库元数据中生成 | 对于批量工作，按行保存效率很低 |
| 乐观版本检查的天然场所 | 没有[标识映射](../标识映射/)的话，同一行可能会被加载两次并被不一致地更新 |

核心矛盾在于对象的便利与数据库的形态之间。行数据入口给了过程式代码对象的舒适感，而又不假装这些对象是一个领域模型。这是它在基于脚本的代码库中的优势，也是它在其他所有地方的弱点：当你想要对象上有行为的那一刻，你就会滑向活动记录；而当你希望对象的形态不同于数据表的那一刻，你就需要一个数据映射器。把它当作针对一个你乐意映射的模式、一次处理一条记录的脚本的正确工具。

## 实现要点

- **让查找器保持分离。** 一个单独的查找器类（或模块）比入口上的静态方法更容易被替换为一个内存中的伪造实现。
- **在边界上转换类型。** 日期、小数、枚举和布尔值应当在入口被构建以及被保存时进行转换，永远不要在调用者中转换。
- **使用乐观锁。** 在 `update()` 中检查的一个版本列，就像示例中那样，可以防止丢失更新；参见[乐观离线锁](../乐观离线锁/)。
- **考虑使用一个标识映射。** 如果一个请求可能会通过两条路径加载同一行，那么查找器中的一个[标识映射](../标识映射/)可以确保两条路径得到同一个入口实例。
- **如果重要的话，只更新发生了变化的部分。** 追踪脏字段并只更新它们，可以减少宽表上的写入冲突。
- **生成它们。** 行入口是机械性的，这让它们很适合根据模式进行代码生成。
- **抵制增加逻辑的诱惑。** 如果你需要记录上有行为，就有意识地决定切换到活动记录，而不是让规则逐渐堆积起来。

## 已知应用

- Fowler 的 PoEAA 用一个人员表的例子介绍了这个模式，并推荐把它与事务脚本一起使用。
- 许多面向 Java、.NET 和 PHP 的代码生成器曾经生成过每张表一个类、每列一个字段并带有保存和删除方法的代码，与单独的查找器或“peer”类一起使用。PHP 的 Propel 库的早期版本就使用了这种对象加 peer 的拆分。
- Zend Framework 1 提供了作为行入口的 `Zend_Db_Table_Row`，并与作为表入口的 `Zend_Db_Table` 配对使用。

## 相关模式

- [表数据入口](../表数据入口/)：每一张表一个对象，而不是每一行一个；更适合基于集合的工作。
- [活动记录](../活动记录/)：加上了业务逻辑的行数据入口。
- [数据映射器](../数据映射器/)：当领域对象不同于数据表的形态时的正确选择。
- [事务脚本](../事务脚本/)：通常的调用者，持有业务规则。
- [标识映射](../标识映射/)：确保在一个会话之内每一行只有一个入口实例。
- [网关](../网关/)：包裹一个外部资源的一般性模式。
- [领域模型](../领域模型/)：当行入口不再够用的时候。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年，第 10 章，“Data Source Architectural Patterns”。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Row Data Gateway”，PoEAA 目录。<https://martinfowler.com/eaaCatalog/rowDataGateway.html>
- Martin Fowler，“Active Record”，PoEAA 目录。<https://martinfowler.com/eaaCatalog/activeRecord.html>
- Martin Fowler，“Gateway”，martinfowler.com，2021 年。<https://martinfowler.com/articles/gateway-pattern.html>
- Deepak Alur、John Crupi 和 Dan Malks，*Core J2EE Patterns: Best Practices and Design Strategies*，第 2 版，Prentice Hall，2003 年。数据访问对象和传输对象模式。
- Wikipedia，“Row data gateway”。<https://en.wikipedia.org/wiki/Row_data_gateway>
- Wikipedia，“Optimistic concurrency control”。<https://en.wikipedia.org/wiki/Optimistic_concurrency_control>
