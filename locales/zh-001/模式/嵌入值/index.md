---
title: 嵌入值
slug: 嵌入值
category: enterprise-application
kind: pattern
summary: 把一个小小的值对象（例如一笔金额或一个日期范围）存储为其所有者数据表中的一组列，而不是存储在一张属于它自己的数据表中。
aliases:
  - 聚合对象映射
  - 组件映射
  - 可嵌入对象
  - Aggregate Object Mapping
  - Component Mapping
  - Embeddable
tags:
  - object-relational-mapping
  - persistence
  - value-objects
  - relational-databases
related:
  - 值对象
  - 货币
  - 依赖映射
  - 序列化大对象
  - 外键映射
  - 数据映射器
  - 基本类型偏执
  - 数据泥团
---
# 嵌入值

## 概要

嵌入值把一个小对象映射到存储其所有者的那张数据表的几个列中。一个预订的每晚房价变成 `reservations` 数据行上的 `rate_amount` 和 `rate_currency`，而它的入住期间变成 `check_in` 和 `check_out`。这个值没有属于它自己的数据表、键或映射器；所有者的映射器从这些列中构建它，并在保存时把它展平回去。

## 别名

在 Oracle TopLink 中称为聚合对象映射（aggregate object mapping，与领域驱动设计中的聚合无关），在 Hibernate 中称为组件映射（component mapping），在 Java Persistence API 中是 `@Embeddable` 和 `@Embedded`，在 Entity Framework Core 中是从属类型（owned types）和复杂类型（complex types），在 Rails 中则是 `composed_of`。

## 意图

让领域模型可以使用丰富的[值对象](https://en.wikipedia.org/wiki/Value_object)，而不必为一张单独的数据表、一次连接以及值所不具有的身份付出代价。

## 问题

一个酒店预订系统有一个 `Reservation`，带有一个每晚房价、一个可选的折扣以及从入住到退房的一段住宿期间。有了一个 `Money` 类型，领域代码会干净得多，它拒绝把欧元加到美元上，并在一个地方处理舍入；还有一个 `DateRange` 类型，它知道如何计算晚数以及检测重叠。没有它们的话，每一个服务都在传递 `amount` 与 `currency` 的配对以及 `start` 与 `end` 的配对，而迟早会有人把一个开始日期与错误的结束日期进行比较。这种坏味道是有名字的：[基本类型偏执](../基本类型偏执/)和[数据泥团](../数据泥团/)。

朴素地持久化这些值对象会让事情变得更糟。一张带有 ID 列、被 `reservations` 通过外键引用的 `money` 表，会把每一次读取都变成一次连接，把每一次写入都变成两次插入。更糟的是，它给了这笔金额一个它不应当拥有的身份：两个每晚 180 美元的预订并不共享一个“金额数据行”，而更新其中一个绝不能更新另一个。这种数据表结构会对领域的某些东西作出错误的建模。

你想要的是内存中的丰富类型和磁盘上的普通列。

## 背景与制约因素

- **值没有身份。** 两个 `Money(180, "USD")` 实例是可以互换的。给它们一个主键，就是发明了一个领域并不具有的身份。
- **值属于一个所有者。** 一个预订的房价从不与另一个预订共享，所以一个外键不会带来任何东西。
- **连接和额外的数据表是有代价的。** 每一张单独的数据表都会给读取增加一次连接，给写入增加一条语句。
- **列必须保持可查询。** 报表需要“按币种统计的收入”和“与下周重叠的预订”，这些需要真实的、有类型的、可索引的列。
- **可选的值让展平变得复杂。** 一个不存在的折扣，必须能够与一个其字段恰好为 null 或零的折扣区分开来。
- **模式会变得更宽。** 每一个嵌入值都会给所有者的数据表增加列，而当一个类两次嵌入同一个值类型时，名字绝不能冲突。

## 解决方案

当所有者的映射器加载一行数据时，它读取值的列并构造值对象。当它保存所有者时，它读取值的字段并把它们写入同一行。值对象本身对数据库一无所知。

使用一个前缀来保持列名的唯一和可读：`rate_amount`、`rate_currency`、`discount_amount`、`discount_currency`。对于一个可选的值，要为缺失确定一条规则，通常是“当它所有的列都为 null 时，这个值就是缺失的”，并用一个检查约束来强制保证它，使半填充的数据行不可能存在。

因为值是不可变的并且是被拥有的，你永远不会就地更新它。领域会替换整个值（`reservation.applyDiscount(new Money(...))`），所有者被标记为脏，而下一次保存会写入新值的每一个列。

参与者：

- **所有者**（`Reservation`），一个拥有自己的数据表和身份的实体。
- **嵌入值**（`Money`、`DateRange`），一个没有任何持久化代码的不可变[值对象](../值对象/)。
- **所有者的映射器**，它把值展平为列，并在加载时重建它们。

## 结构

```mermaid
flowchart LR
  subgraph Memory["In memory"]
    R["Reservation<br/>id, guestId"]
    S["DateRange<br/>start, end"]
    M1["Money (rate)<br/>amount, currency"]
    M2["Money (discount)<br/>optional"]
    R --> S
    R --> M1
    R --> M2
  end
  subgraph Table["reservations table"]
    C["id | guest_id<br/>check_in | check_out<br/>rate_amount | rate_currency<br/>discount_amount | discount_currency"]
  end
  Mapper["ReservationMapper"] -- "flatten on save" --> Table
  Mapper -- "rebuild on load" --> Memory
```

内存中的三个值对象变成了一行中的六个列。映射器是唯一知道这些前缀和 null 规则的代码。没有连接：整个预订，包括它的值，都通过一次单行读取返回。

## 示例

`Money` 把辅币单位（分）存储为一个 `bigint` 列，以避免浮点误差。折扣是可选的，而一个检查约束让它的两个列要么都被设置，要么都为 null。

```typescript
interface Sql {
  query<T>(text: string, params?: readonly unknown[]): Promise<T[]>;
}

class Money {
  constructor(readonly minorUnits: bigint, readonly currency: string) {
    if (!/^[A-Z]{3}$/.test(currency)) throw new RangeError(`bad currency ${currency}`);
  }
  times(n: number): Money {
    return new Money(this.minorUnits * BigInt(n), this.currency);
  }
  minus(other: Money): Money {
    if (other.currency !== this.currency) throw new Error("currency mismatch");
    return new Money(this.minorUnits - other.minorUnits, this.currency);
  }
  equals(other: Money): boolean {
    return this.minorUnits === other.minorUnits && this.currency === other.currency;
  }
}

class DateRange {
  constructor(readonly start: string, readonly end: string) {
    if (end <= start) throw new RangeError("end must be after start"); // ISO dates compare lexically
  }
  get nights(): number {
    return Math.round((Date.parse(this.end) - Date.parse(this.start)) / 86_400_000);
  }
  overlaps(other: DateRange): boolean {
    return this.start < other.end && other.start < this.end;
  }
}

class Reservation {
  constructor(
    readonly id: string,
    readonly guestId: string,
    public stay: DateRange,
    public nightlyRate: Money,
    public discount: Money | null = null,
  ) {}

  get total(): Money {
    const gross = this.nightlyRate.times(this.stay.nights);
    return this.discount ? gross.minus(this.discount) : gross;
  }
}

type ReservationRow = {
  id: string;
  guest_id: string;
  check_in: string;
  check_out: string;
  rate_amount: string; // bigint arrives as a string from most drivers
  rate_currency: string;
  discount_amount: string | null;
  discount_currency: string | null;
};

const COLUMNS =
  "id, guest_id, check_in::text, check_out::text, rate_amount, rate_currency, discount_amount, discount_currency";

class ReservationMapper {
  constructor(private readonly db: Sql) {}

  private static toMoney(amount: string | null, currency: string | null): Money | null {
    if (amount === null && currency === null) return null; // all-null means "no value"
    if (amount === null || currency === null) throw new Error("half-populated Money columns");
    return new Money(BigInt(amount), currency);
  }

  private static load(row: ReservationRow): Reservation {
    return new Reservation(
      row.id,
      row.guest_id,
      new DateRange(row.check_in, row.check_out),
      ReservationMapper.toMoney(row.rate_amount, row.rate_currency)!,
      ReservationMapper.toMoney(row.discount_amount, row.discount_currency),
    );
  }

  async find(id: string): Promise<Reservation | undefined> {
    const [row] = await this.db.query<ReservationRow>(`SELECT ${COLUMNS} FROM reservations WHERE id = $1`, [id]);
    return row && ReservationMapper.load(row);
  }

  // Embedded columns are ordinary columns, so the database can filter on them.
  async findOverlapping(roomId: string, stay: DateRange): Promise<Reservation[]> {
    const rows = await this.db.query<ReservationRow>(
      `SELECT ${COLUMNS} FROM reservations
        WHERE room_id = $1 AND check_in < $3 AND $2 < check_out`,
      [roomId, stay.start, stay.end],
    );
    return rows.map(ReservationMapper.load);
  }

  async save(r: Reservation): Promise<void> {
    await this.db.query(
      `UPDATE reservations
          SET check_in = $2, check_out = $3,
              rate_amount = $4, rate_currency = $5,
              discount_amount = $6, discount_currency = $7
        WHERE id = $1`,
      [
        r.id,
        r.stay.start,
        r.stay.end,
        r.nightlyRate.minorUnits.toString(),
        r.nightlyRate.currency,
        r.discount?.minorUnits.toString() ?? null,
        r.discount?.currency ?? null,
      ],
    );
  }
}

// Usage: extend a stay by one night and apply a loyalty discount.
export async function extendWithLoyalty(db: Sql, reservationId: string, roomId: string): Promise<Money> {
  const mapper = new ReservationMapper(db);
  const r = await mapper.find(reservationId);
  if (!r) throw new Error(`No reservation ${reservationId}`);

  const end = new Date(Date.parse(r.stay.end) + 86_400_000).toISOString().slice(0, 10);
  const longer = new DateRange(r.stay.start, end);
  const clashes = (await mapper.findOverlapping(roomId, longer)).filter((o) => o.id !== r.id);
  if (clashes.length > 0) throw new Error("room is booked for the extra night");

  r.stay = longer; // replace values, never mutate them
  r.discount = new Money(2_000n, r.nightlyRate.currency);
  await mapper.save(r);
  return r.total;
}
```

起支撑作用的约束让可选的值保持连贯：

```sql
ALTER TABLE reservations ADD CONSTRAINT discount_all_or_nothing
  CHECK ((discount_amount IS NULL) = (discount_currency IS NULL));
```

这个重叠查询展示了相对于把值存储为一个大对象或 JSON 文档的主要优势：`check_in` 和 `check_out` 是真正的日期列，所以 `(room_id, check_in)` 上的一个索引可以服务于可用性检查。

## 何时使用

- 这个对象是一个[值对象](../值对象/)：由它的属性来定义，不可变，并且从不通过身份被共享。[货币](../货币/)、日期范围、地址、坐标和度量是经典的情形。
- 这个值有少数几个字段和一个固定的形态。
- 每一个所有者至多有一个这样的值，或者是一个很小的固定数量（账单地址和收货地址）。
- 你需要按值的字段进行查询、排序或索引。
- 你在重构以摆脱基本类型偏执，并希望数据库模式保持原样：列已经存在了，只有内存中的模型发生变化。

## 何时不使用

- 所有者拥有数量可变的值，例如一个电话号码列表。列无法重复；使用一张带有[依赖映射](../依赖映射/)的子数据表。
- 这个对象有身份或者是共享的，例如一位被许多订单引用的客户。使用[外键映射](../外键映射/)。
- 这个值是一个你从不按字段查询的深层或不规则的结构（嵌套的选项、一棵配置树）。一个[序列化大对象](../序列化大对象/)可以避免几十个稀疏的列。
- 许多所有者嵌入同一个大型值，而数据表的宽度已经成了一个问题。非常宽的数据行会损害缓存效率，并让模式难以阅读。
- 值的形态经常变化。每一个新字段都意味着对每一张嵌入它的所有者数据表进行一次模式迁移。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 内存中是丰富的值类型，磁盘上是普通的列。 | 所有者的数据表会随着每一个嵌入值而变得更宽。 |
| 没有连接，也没有额外的插入：值随它的所有者一起加载和保存。 | 可选的值需要一个关于缺失的约定，外加一个强制保证它的约束。 |
| 列保持有类型、可索引，并且任何 SQL 工具都可以查询。 | 只适用于单个值或固定数量的值，不适用于集合。 |
| 如实地反映了领域：这个值在模式中同样没有身份。 | 修改值类型的字段，意味着要迁移每一张嵌入它的数据表。 |
| 现有的反规范化的列可以在不修改模式的情况下被包装为值对象。 | 列前缀和命名必须手工管理，或者通过 ORM 配置来管理。 |

核心矛盾在于代码中富有表现力的类型与一个扁平的、固定的关系数据行之间。嵌入值通过保持数据库扁平、并把结构移入映射器来解决它，对于小型的值来说，这几乎总是正确的选择。当这个“值”不再小巧和固定时，它就不再奏效了：一旦你需要一个列表、身份或者一个深层的结构，就去寻求一种不同的映射，而不是增加更多的列。

## 实现要点

- **把 null 规则写下来。** “所有列都为 null 意味着缺失”是常见的约定。用一个检查约束来强制保证它，并让映射器在遇到半填充的数据行时大声地失败，而不是去猜测。
- **当心“空值”陷阱。** 有些 ORM 无法区分一个缺失的嵌入值与一个所有字段都为 null 的嵌入值，在两种情况下都返回 `null`。如果一个全为 null 的值在你的领域中是有意义的，就增加一个显式的存在性列。
- **一致地使用前缀。** 选择 `<role>_<field>`（`rate_amount`、`discount_amount`），使同一类型的两次嵌入不会发生冲突。
- **以辅币单位存储金额**，使用整数或定点小数，永远不要使用浮点数。
- **节制地嵌套。** 一个嵌入了一个地理坐标的地址是可行的，但深层的嵌套会产生很长的列名和复杂的映射器。
- **按值进行比较。** 给值对象一个 `equals` 方法；比较引用的脏检查会认为一个刚刚加载的值与已存储的值不同。

## 已知应用

- Java Persistence API 的 `@Embeddable` 类，由 Hibernate（它称之为组件）和 EclipseLink 实现，把值类型映射到拥有它的实体的数据表中，并用 `@AttributeOverride` 来指定列名。
- Entity Framework Core 默认把用 `OwnsOne` 映射的从属实体类型映射到所有者数据表的列，而 EF Core 8 为类似值的对象增加了复杂类型。
- Ruby on Rails 的 Active Record 中的 `composed_of` 从一个模型的几个列中构建值对象。
- TypeORM 支持嵌入实体，它会把被嵌入的类的列加上一个前缀，添加到父数据表中。

## 相关模式

- [值对象](../值对象/)：这个模式所持久化的那一类对象。
- [货币](../货币/)：最常见的嵌入值。
- [依赖映射](../依赖映射/)：用于以可变长度的集合形式出现、并且需要一张子数据表的被拥有的值。
- [序列化大对象](../序列化大对象/)：把一个值或对象图存储为一个大对象列，用可查询性换取灵活性。
- [外键映射](../外键映射/)：用于拥有自己身份的被引用对象。
- [数据映射器](../数据映射器/)：所有者的数据映射器执行展平。
- [基本类型偏执](../基本类型偏执/)和[数据泥团](../数据泥团/)：嵌入值有助于在不修改模式的情况下消除的代码坏味道。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。这个模式的出处。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Embedded Value”，Catalog of Patterns of Enterprise Application Architecture。<https://martinfowler.com/eaaCatalog/embeddedValue.html>
- Martin Fowler，“ValueObject”，martinfowler.com bliki。<https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。关于值对象的那一章。<https://www.informit.com/store/domain-driven-design-tackling-complexity-in-the-heart-9780321125217>
- Microsoft，“Owned Entity Types”，Entity Framework Core 文档。<https://learn.microsoft.com/en-us/ef/core/modeling/owned-entities>
- Microsoft，“What's New in EF Core 8”（使用复杂类型的值对象）。<https://learn.microsoft.com/en-us/ef/core/what-is-new/ef-core-8.0/whatsnew>
- Ruby on Rails API，“ActiveRecord::Aggregations::ClassMethods”（`composed_of`）。<https://api.rubyonrails.org/classes/ActiveRecord/Aggregations/ClassMethods.html>
- TypeORM 文档，“Embedded Entities”。<https://typeorm.io/embedded-entities>
- Hibernate ORM 用户指南，“Embeddable values”。<https://docs.jboss.org/hibernate/orm/current/userguide/html_single/Hibernate_User_Guide.html>
