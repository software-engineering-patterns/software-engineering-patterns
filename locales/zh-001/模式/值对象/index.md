---
title: 值对象
slug: 值对象
category: enterprise-application
kind: pattern
summary: 一个小型的、通常不可变的对象，它的相等性基于它所持有的值而不是身份，例如一个日期范围、一个电子邮件地址或一笔金额。
aliases:
  - 值类型
  - Value Type
tags:
  - poeaa
  - domain-driven-design
  - immutability
  - modeling
related:
  - 货币
  - 实体
  - 不可变对象
  - 嵌入值
  - 基本类型偏执
  - 以对象取代基本类型
  - 将引用对象改为值对象
  - 智能构造器
---
# 值对象

## 概要

值对象把一个描述性的概念，例如一个日期范围、一个电子邮件地址、一个数量或一笔金额，建模为一个身份仅仅就是其值的对象。两个具有相同值的值对象是可以互换的，所以相等性比较的是值，而不是引用。因为它们可以互换，值对象应当是不可变的：你替换一个值对象，而从不编辑它。它们是让一个领域模型保持诚实的小而锋利的积木。

## 别名

值类型（Value Type）。Ward Cunningham 更早的“完整值”（Whole Value）模式描述了同样的直觉：把领域中的一个量表示为一个携带着它自身含义的对象，而不是一个光秃秃的数字或字符串。

## 意图

把一个由其属性所定义的领域概念，表示为一个能自我校验的、不可变的、具有基于值的相等性的对象，使它可以被自由地共享、复制、比较和传递，而不会产生别名缺陷，并使关于这个概念的规则住在一个地方。

## 问题

设想一家小型连锁酒店的预订服务。一个预订有一个客人电子邮件以及一个入住日期和一个退房日期。在第一个版本中，它们是普通的字段：

```typescript
interface Booking {
  roomId: string;
  guestEmail: string;
  checkIn: Date;
  checkOut: Date;
}
```

在一年之中，以下这些缺陷进入了缺陷追踪系统：

- **别名。** 一个员工工具复制一个预订，为第二个房间创建一个相似的预订：`{ ...original, roomId: "204" }`。展开运算复制的是对同一些 `Date` 对象的引用。当前台员工用 `copy.checkOut.setDate(copy.checkOut.getDate() + 1)` 延长第二次住宿时，第一个预订的退房日期也随之移动了。Fowler 称之为[别名缺陷](https://martinfowler.com/bliki/AliasingBug.html)，它之所以存在，仅仅是因为一个可变的对象被当作一个值来对待。
- **分散的规则。** “退房必须晚于入住”在网页表单、API 处理器和导入作业中都被执行了，每一处都略有不同。导入作业接受零晚的住宿。
- **错误的相等性。** 重复检测使用 `a.checkIn === b.checkIn`，它比较的是引用，对于两个分别解析出来的日期总是为假。
- **不一致的规范化。** `Pat@Example.COM` 和 `Pat@example.com` 产生了两份客人档案，因为没有人就在哪里规范化电子邮件达成一致。
- **重复的计算。** 晚数在四个地方被计算，其中一处把夏令时弄错了，因为它把本地时间的毫秒数除以 24 小时。

每一个缺陷都很小。合在一起，它们就是[基本类型偏执](../基本类型偏执/)这种坏味道：一个带有规则的领域概念，被一个对这些规则一无所知的通用类型所表示。

## 背景与制约因素

- **有些概念没有身份。** 一位客人有身份（同一位客人可以修改他们的电子邮件）。一个日期范围则没有：覆盖同样那些夜晚的两个范围就是同一个范围。
- **引用共享起来很廉价，修改起来却很危险。** 共享一个对象是高效的，直到有人就地修改了它。
- **校验想要一个单一的归宿。** 如果每一个调用者都进行校验，每一个调用者的校验方式都会不同。
- **语言默认使用引用相等性。** 在 JavaScript 中，对于对象，`===`、`Map` 的键以及 `Set` 的成员资格全都比较引用。
- **小类型是有代价的。** 每一个新类型都需要构造、序列化、持久化映射，以及一个大家都认同的名字。
- **持久化偏爱扁平的列。** 数据库把一个日期范围存储为两个列，而不是一个对象。

## 解决方案

把这个概念包裹在一个小类中，它：

1. **在构造时进行校验。** 一个私有构造函数和一个静态工厂（一个[智能构造器](../智能构造器/)）确保不可能存在任何无效的实例。一旦你持有一个 `DateRange`，它就是一个有效的范围。
2. **是不可变的。** 所有的字段都是只读的，而“修改性”的操作会返回一个新的实例。这彻底消除了别名缺陷：共享一个不可变的值总是安全的。（参见[不可变对象](../不可变对象/)。）
3. **按值进行比较。** 一个 `equals` 方法比较各个属性。在语言允许的情况下，也覆盖相等性和哈希；在 TypeScript 中，你提供 `equals`，并在需要哈希集合时提供一个规范的字符串 `key`。
4. **拥有它的行为。** 诸如 `nights`、`overlaps` 和 `extendBy` 之类的方法住在值上，而不是在散落于代码库各处的工具函数中。

参与者很简单：

- **值对象**：具有值相等性和领域行为的不可变类型。
- **所有者**：通常是一个[实体](../实体/)或另一个值对象，它把值作为属性持有，并替换它们，而不是修改它们。

值对象是[领域驱动设计](https://en.wikipedia.org/wiki/Domain-driven_design)的核心，在那里 Eric Evans 把它们与实体进行了对比：一个实体是由一条在变化中持续存在的身份线索来定义的，而一个值对象仅仅由它的属性来定义。在 *Patterns of Enterprise Application Architecture*（PoEAA）中，Fowler 把值对象作为一个基础模式来介绍，并指出决定性的问题在于相等性是基于身份还是基于值。[货币](../货币/)是所有值对象中最著名的一个，并且有它自己的条目。

## 结构

```mermaid
classDiagram
    class Booking {
        +id: string
        +roomId: string
        +guest: EmailAddress
        +stay: DateRange
        +extend(nights)
    }
    class DateRange {
        <<value object>>
        +checkIn: string
        +checkOut: string
        +nights: number
        +overlaps(other) boolean
        +extendBy(nights) DateRange
        +equals(other) boolean
    }
    class EmailAddress {
        <<value object>>
        +value: string
        +domain: string
        +equals(other) boolean
    }
    Booking *-- DateRange
    Booking *-- EmailAddress
```

`Booking` 是一个实体：它有一个 ID，并且它的状态会随着时间而变化。它的属性 `stay` 和 `guest` 是值。当一次住宿被延长时，预订用 `extendBy` 返回的一个新的 `DateRange` 替换掉它原来的那个；旧的范围从不被修改，所以任何其他持有它的代码都不受影响。

## 示例

一个共享的错误类型和两个值对象。日期被存储为自 Unix 纪元以来以 UTC 计的天数，这对于诸如酒店晚数之类的整日概念来说，避开了时区和夏令时的问题。

```typescript
export class InvalidValueError extends Error {
  constructor(kind: string, raw: string) {
    super(`Invalid ${kind}: "${raw}"`);
    this.name = "InvalidValueError";
  }
}

const DAY_MS = 86_400_000;

function toEpochDay(iso: string): number {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) throw new InvalidValueError("date", iso);
  const [year, month, day] = [Number(match[1]), Number(match[2]), Number(match[3])];
  const ms = Date.UTC(year, month - 1, day);
  const check = new Date(ms);
  if (check.getUTCMonth() !== month - 1 || check.getUTCDate() !== day) throw new InvalidValueError("date", iso);
  return ms / DAY_MS;
}

const toIso = (epochDay: number): string => new Date(epochDay * DAY_MS).toISOString().slice(0, 10);

export class DateRange {
  private constructor(private readonly start: number, private readonly end: number) {
    Object.freeze(this);
  }

  static of(checkIn: string, checkOut: string): DateRange {
    const start = toEpochDay(checkIn);
    const end = toEpochDay(checkOut);
    if (end <= start) throw new InvalidValueError("date range", `${checkIn}..${checkOut}`);
    return new DateRange(start, end);
  }

  get checkIn(): string { return toIso(this.start); }
  get checkOut(): string { return toIso(this.end); }
  get nights(): number { return this.end - this.start; }

  overlaps(other: DateRange): boolean {
    return this.start < other.end && other.start < this.end;
  }

  includesNightOf(date: string): boolean {
    const day = toEpochDay(date);
    return day >= this.start && day < this.end;
  }

  extendBy(nights: number): DateRange {
    if (!Number.isInteger(nights) || this.end + nights <= this.start) {
      throw new InvalidValueError("extension", String(nights));
    }
    return new DateRange(this.start, this.end + nights);
  }

  equals(other: DateRange): boolean {
    return this.start === other.start && this.end === other.end;
  }

  get key(): string { return `${this.checkIn}/${this.checkOut}`; }
  toString(): string { return this.key; }
  toJSON(): { checkIn: string; checkOut: string } { return { checkIn: this.checkIn, checkOut: this.checkOut }; }
}

export class EmailAddress {
  private constructor(readonly value: string) {
    Object.freeze(this);
  }

  static parse(raw: string): EmailAddress {
    const trimmed = raw.trim();
    const at = trimmed.lastIndexOf("@");
    if (at < 1 || at === trimmed.length - 1 || /\s/.test(trimmed)) throw new InvalidValueError("email", raw);
    // The domain part is case-insensitive; the local part is kept as entered.
    return new EmailAddress(`${trimmed.slice(0, at)}@${trimmed.slice(at + 1).toLowerCase()}`);
  }

  get domain(): string { return this.value.slice(this.value.lastIndexOf("@") + 1); }
  equals(other: EmailAddress): boolean { return this.value === other.value; }
  toString(): string { return this.value; }
  toJSON(): string { return this.value; }
}
```

实体持有值并替换它们。它从不深入一个值内部去修改它：

```typescript
export class Booking {
  constructor(
    readonly id: string,
    readonly roomId: string,
    private guestEmail: EmailAddress,
    private dates: DateRange,
  ) {}

  get guest(): EmailAddress { return this.guestEmail; }
  get stay(): DateRange { return this.dates; }

  extend(nights: number): void {
    this.dates = this.dates.extendBy(nights); // replace, never mutate
  }

  changeGuestEmail(email: EmailAddress): void {
    this.guestEmail = email;
  }

  conflictsWith(other: Booking): boolean {
    return this.roomId === other.roomId && this.id !== other.id && this.stay.overlaps(other.stay);
  }
}

// Usage
const stay = DateRange.of("2026-07-10", "2026-07-13");
const first = new Booking("b-1", "203", EmailAddress.parse(" Pat@Example.COM "), stay);
const second = new Booking("b-2", "204", EmailAddress.parse("pat@example.com"), stay); // sharing is safe

second.extend(1);
console.log(first.stay.toString(), second.stay.toString()); // 2026-07-10/2026-07-13 2026-07-10/2026-07-14
console.log(first.guest.equals(second.guest));              // false: local part case is preserved
console.log(stay.equals(DateRange.of("2026-07-10", "2026-07-13"))); // true
console.log(stay === DateRange.of("2026-07-10", "2026-07-13"));      // false: never use === for values

// JavaScript collections compare object references, so key by the canonical string.
const nightsByRange = new Map<string, number>();
nightsByRange.set(stay.key, stay.nights);
console.log(nightsByRange.get(DateRange.of("2026-07-10", "2026-07-13").key)); // 3

DateRange.of("2026-02-30", "2026-03-02"); // throws InvalidValueError: Invalid date: "2026-02-30"
```

注意消失了什么。“退房晚于入住”的规则、晚数、重叠检查以及电子邮件规范化，每一个都恰好只存在一次。问题中的别名缺陷不可能发生，因为 `extend` 换入了一个新的范围，而共享的那个是被冻结的。而任何接收一个 `DateRange` 的函数都可以跳过校验，因为一个无效的范围是无法被构造出来的。

## 何时使用

- 一个概念完全由它的属性来定义：金额、数量、度量、范围、坐标、地址、诸如 SKU 或 ISBN 之类的标识符、电子邮件地址、颜色。
- 一个基本类型（`string`、`number`、`Date`）携带着目前在好几个地方被检查的规则。
- 好几个字段总是一起出现（一个开始和一个结束、一笔金额和一个币种、一个纬度和一个经度）；这就是[数据泥团](../数据泥团/)这种坏味道。
- 你在几个所有者之间共享一个对象，并且需要排除别名缺陷。
- 你希望函数签名说出它们的意思：`reserve(room: RoomNumber, stay: DateRange)`，而不是 `reserve(room: string, from: Date, to: Date)`。

## 何时不使用

- 这个东西有一个在其属性变化时持续存在的身份，例如一位客户、一个订单或一个银行账户。把它建模为一个[实体](../实体/)。
- 数据是一个跨越边界、没有任何行为的临时载体，例如一个请求负载。一个[数据传输对象](../数据传输对象/)就足够了；在边缘把它转换为值对象。
- 额外的类型没有增加任何东西：一个用作循环计数器的普通 `number` 或者一个 `boolean` 标志就挺好。
- 你只需要编译器阻止你把两个字符串弄混，而不需要行为或校验。一个[品牌类型](../品牌类型/)更轻量。
- 在一个紧凑的数值循环中，分配数百万个小对象会明显地太慢。在热点循环内部保持使用基本类型，并对结果进行包装。

## 权衡

| 优点 | 缺点 |
| --- | --- |
| 校验和领域规则住在一个地方 | 更多需要命名、构造、序列化和映射到存储的类型 |
| 不可变的值可以安全地共享、缓存，并跨线程使用 | 每一次“修改”都会分配一个新的对象 |
| 值相等性与领域谈论这个概念的方式相吻合 | JavaScript 没有提供原生的值相等性；你必须一致地使用 `equals` 和键 |
| 签名变得自带文档并经过类型检查 | 持久化和序列化需要显式的映射代码 |
| 在构造上就消除了别名缺陷 | 刚接触这个思想的团队可能会包装一切，包括那些有身份的概念 |

核心矛盾在于表达力与繁文缛节之间。一个基本类型创建起来毫不费力，在它的规则开始到处泄漏之前没有任何代价；一个值对象要付出一个类、一个工厂和一些映射的代价，然后在每一次调用者无需检查就能信任它的时候得到回报。为那些携带规则或成组出现的概念创建值对象，而让真正没有规则的数据保持为基本类型。不可变性是不能妥协的那一部分：一个可变的“值对象”是两头的坏处都占了，既要付出一个类的代价，又有一个共享引用的别名缺陷。

## 实现要点

- **冻结，并让字段只读。** `readonly` 只由编译器强制执行；`Object.freeze(this)` 还能阻止运行时的修改。冻结是浅层的，所以一个值对象应当只持有基本类型或其他不可变的值。
- **永远不要暴露可变的内部。** 返回一个已存储的 `Date` 或数组会让调用者修改它。存储基本类型（就像示例用天数所做的那样），或者返回副本。
- **为集合提供一个规范的键。** `Map` 和 `Set` 按引用比较对象。一个 `key` 字符串，或者一个为相等的值返回同一个实例的驻留缓存，可以让值能被用作键。
- **有意识地进行序列化。** `toJSON` 控制网络传输格式；一个与之相配的静态解析函数恢复这个值。不要让一个通用的序列化器绕过工厂及其校验来重建实例。
- **作为列而不是数据表来持久化。** 用[嵌入值](../嵌入值/)把一个值映射到它的所有者的数据表中，或者当它很复杂时，用[序列化大对象](../序列化大对象/)把它映射到单个列中。值很少值得拥有它们自己的数据表，并且在领域中绝不值得拥有它们自己的标识列。
- **通过重构来实现。** [以对象取代基本类型](../以对象取代基本类型/)为一个基本类型引入一个值对象；[将引用对象改为值对象](../将引用对象改为值对象/)把一个共享的可变对象变成一个不可变的值。
- **当作纯函数来测试。** 值对象没有依赖，所以它们的测试快速而详尽：构造规则、相等性以及每一项操作。
- **在存在语言支持时使用它。** Java 的 record、C# 的 record 类型以及 Kotlin 的 data class 开箱即用地提供了值相等性；TypeScript 没有，所以让 `equals` 方法靠近它所比较的字段。

## 已知应用

- Java 平台的 `java.time` 类型（`LocalDate`、`Duration`、`Instant`）是具有值相等性的不可变值，这是对可变的 `java.util.Date` 的直接反应。
- `java.math.BigDecimal` 和 Python 的 `decimal.Decimal` 是不可变的数值。
- C# 的 `record` 类型和 Java 的 `record` 类是为具有结构相等性的类值类型而设计的语言特性。
- 微软的 .NET 微服务架构指南在其领域驱动设计章节中展示了一个带有 `Address` 示例的 `ValueObject` 基类。
- Java、C#、Python 和 JavaScript 中的字符串是不可变的值，这就是为什么它们可以被共享并用作键，而无需防御性的副本。

## 相关模式

- [货币](../货币/)：一个用于金额和币种的值对象，带有算术、舍入和分配规则。
- [实体](../实体/)：带有身份和生命周期的对应物；实体把值对象作为属性持有。
- [不可变对象](../不可变对象/)：一般性的技术；值对象在其之上增加了值相等性和领域行为。
- [嵌入值](../嵌入值/)：如何把一个值对象的字段存储在它的所有者的数据表中。
- [基本类型偏执](../基本类型偏执/)：值对象所治愈的坏味道。
- [以对象取代基本类型](../以对象取代基本类型/)：引入一个值对象的重构手法。
- [将引用对象改为值对象](../将引用对象改为值对象/)：把一个共享的可变对象转换为一个值的重构手法。
- [智能构造器](../智能构造器/)：保证每一个实例都有效的构造技术。

## 参考文献与延伸阅读

- Martin Fowler，*Patterns of Enterprise Application Architecture*，Addison-Wesley，2002 年。目录条目“Value Object”和“Money”。<https://martinfowler.com/books/eaa.html>
- Martin Fowler，“Value Object”，martinfowler.com 上的目录摘要。<https://martinfowler.com/eaaCatalog/valueObject.html>
- Martin Fowler，“ValueObject”，martinfowler.com bliki，2016 年。<https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。第 5 章对比了实体与值对象。
- Vaughn Vernon，*Implementing Domain-Driven Design*，Addison-Wesley，2013 年。用整整一章来讲解值对象的设计。
- Dan Bergh Johnsson、Daniel Deogun 和 Daniel Sawano，*Secure by Design*，Manning，2019 年。引入了“领域基本类型”，即被用作一项安全措施的值对象。<https://www.manning.com/books/secure-by-design>
- Ward Cunningham，“The CHECKS Pattern Language of Information Integrity”，载于 James O. Coplien 和 Douglas C. Schmidt（编），*Pattern Languages of Program Design*，Addison-Wesley，1995 年。包括“Whole Value”模式。
- Microsoft，“Implement value objects”，.NET Microservices: Architecture for Containerized .NET Applications。<https://learn.microsoft.com/en-us/dotnet/architecture/microservices/microservice-ddd-cqrs-patterns/implement-value-objects>
- Wikipedia，“Value object”。<https://en.wikipedia.org/wiki/Value_object>
