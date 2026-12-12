---
title: 数据泥团
slug: 数据泥团
category: code-smells
kind: code-smell
summary: 同样的几个数据项通过字段和参数列表结伴而行，却从未被组成一个属于它们自己的对象。
aliases:
  - 数据泥团
  - 数据簇
  - Data Clumps
tags:
  - refactoring
  - parameters
  - domain-modeling
  - abstraction
related:
  - 过长参数列表
  - 基本类型偏执
  - 引入参数对象
  - 提炼类
  - 保持对象完整
  - 值对象
  - 纯数据类
  - 依恋情结
---
# 数据泥团

## 概要

数据泥团是一些总是一起出现的值：好几个类中同样的三四个字段，许多函数签名中同样的一小撮参数。一个开始时间、一个结束时间和一个时区。一条街道、一座城市、一个邮政编码和一个国家。一个金额和一种货币。它们显然属于一体，但代码从来没有这样说过，所以每一个函数都必须分别接收、验证并传递它们。解药是给这个泥团一个名称和一个类型，然后让行为围绕它聚集起来。

## 症状

- 同一组参数以相同或几乎相同的顺序出现在许多函数签名之中：日历、预订服务、冲突检查器和提醒调度器中的 `(startsAt, endsAt, timeZone)`。
- 好几个类声明了同一组带有匹配前缀的字段：`billingStreet`、`billingCity`、`billingPostalCode` 紧挨着 `shippingStreet`、`shippingCity`、`shippingPostalCode`。
- 数据库表、API 载荷和表单模型重复着同样的列分组。
- 对这一组的验证（结束在开始之后，邮政编码对于国家有效）在接收这一组的每一个地方都被重复，或者在其中一些地方缺失了。
- 调用方有时会以错误的顺序传递这些值，而编译器帮不上忙，因为它们都共享同一个类型。
- 接收这个泥团并从中计算出某种东西（时长、格式化后的地址）的小辅助函数，散布在各个模块之中。

Fowler 和 Beck 提供了一个清晰的测试：删除其中一个值。如果其余的值单独来看不再有意义，它们就构成了一个泥团，并且想要成为一个对象。一个没有结束时间的开始时间是半个想法；一个没有国家的邮政编码是含糊的。

## 危害

一个数据泥团是一个缺失的概念。领域中有一个“时间段”或一个“地址”，但代码中只有零散的值，所以这个想法本应拥有的一切最终都去了别的地方。

- **签名变得冗长而脆弱。** 每一个触及这个概念的函数都接收三四个参数，而不是一个。单是这一点就会导致[过长参数列表](../过长参数列表/)异味，而添加第五个成员（比如说事后添加的一个时区）意味着要编辑调用链中的每一个签名。
- **规则被重复或被遗忘。** “结束必须在开始之后”应当在一个时间段被创建时检查一次。有了零散的值，每一个接收方要么再检查一遍，要么相信上游的某个人已经检查过了。两者都很糟糕：前者重复了代码，后者让无效的数据通过那条忘了检查的路径进入系统。
- **实参的混淆也能通过编译。** 两个 `Date` 参数，或者两个 `string` 参数，可以被调换而不产生任何类型错误。调换开始和结束会产生负数的时长和颠倒的重叠检查，而这些只会在边界情况中显现出来。
- **行为没有家。** 时长、重叠、包含和格式化是时间段上的自然操作。没有一个可以放置它们的类型，它们就变成了工具模块中的自由函数，并且常常被写了两遍。
- **它隐藏了领域语言。** 团队中的人说的是“时间段”。代码说的是 `startsAt, endsAt, timeZone`。这种不匹配让代码更难阅读，也更难讨论。

## 成因

- **增量式增长。** 一个函数一开始有 `startsAt` 和 `endsAt`。后来有人为了修复一个缺陷添加了 `timeZone`。每一步都很小，而没有人停下来注意到这个三元组已经变成了一个概念。
- **照搬存储或传输的形态。** 数据库的行和 JSON 载荷是扁平的，所以读取它们的代码也保持扁平，而这种扁平向内蔓延。
- **复制粘贴签名。** 一个新的函数是通过复制一个邻居写成的，继承了它的参数列表。
- **不愿意创建小的类型。** 一些团队把一个只有两个字段的类视为繁文缛节。在 TypeScript 中，一个内联的对象类型让人感觉很廉价，但它很少得到一个名称或行为，所以它并不能解决问题。
- **[基本类型偏执](../基本类型偏执/)。** 为领域概念使用内置类型的习惯，往往会让多值的概念保持为一团基本类型。

## 示例

一个会议室预订系统把开始时间、结束时间和时区穿过每一层传递。

```typescript
interface Booking {
  roomId: string;
  organizerEmail: string;
  startsAt: Date;
  endsAt: Date;
  timeZone: string;
}

function durationMinutes(startsAt: Date, endsAt: Date): number {
  return (endsAt.getTime() - startsAt.getTime()) / 60_000;
}

function overlaps(aStart: Date, aEnd: Date, bStart: Date, bEnd: Date): boolean {
  return aStart < bEnd && bStart < aEnd;
}

function formatSlot(startsAt: Date, endsAt: Date, timeZone: string): string {
  const fmt = new Intl.DateTimeFormat("en-US", { timeZone, dateStyle: "medium", timeStyle: "short" });
  return `${fmt.format(startsAt)} to ${fmt.format(endsAt)}`;
}

class BookingService {
  constructor(private readonly bookings: Booking[] = []) {}

  book(roomId: string, organizerEmail: string, startsAt: Date, endsAt: Date, timeZone: string): Booking {
    if (endsAt <= startsAt) throw new Error("Booking must end after it starts");
    if (durationMinutes(startsAt, endsAt) > 240) throw new Error("Bookings are limited to 4 hours");
    const clash = this.bookings.find(
      (b) => b.roomId === roomId && overlaps(b.startsAt, b.endsAt, startsAt, endsAt),
    );
    if (clash) throw new Error(`Room is taken ${formatSlot(clash.startsAt, clash.endsAt, clash.timeZone)}`);
    const booking = { roomId, organizerEmail, startsAt, endsAt, timeZone };
    this.bookings.push(booking);
    return booking;
  }
}

// A call site where the order of arguments is easy to get wrong.
const service = new BookingService();
service.book("room-4b", "dana@example.com", new Date("2026-03-02T15:00:00Z"), new Date("2026-03-02T16:00:00Z"), "America/Chicago");
```

对 `startsAt`、`endsAt` 和 `timeZone` 应用删除测试：离开了其他值，它们中没有一个有多大意义。“结束在开始之后”的检查只住在 `book` 之中，所以下个季度添加的一条改期路径必须记得重复它。而 `overlaps` 一连接收四个日期，这个签名几乎是在邀请调换实参。

这次重构从[引入参数对象](../引入参数对象/)（或者针对 `Booking` 上的字段使用[提炼类](../提炼类/)）开始，创建一个 `TimeSlot`。接下来是让整个练习物有所值的那一步：把使用这个泥团的行为移到新的类型上。

```typescript
export class TimeSlot {
  private constructor(
    readonly startsAt: Date,
    readonly endsAt: Date,
    readonly timeZone: string,
  ) {}

  static of(startsAt: Date, endsAt: Date, timeZone: string): TimeSlot {
    if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) throw new Error("Invalid date");
    if (endsAt <= startsAt) throw new Error("A time slot must end after it starts");
    // Throws a RangeError for an unknown IANA time zone name.
    new Intl.DateTimeFormat("en-US", { timeZone });
    return new TimeSlot(new Date(startsAt), new Date(endsAt), timeZone);
  }

  get durationMinutes(): number {
    return (this.endsAt.getTime() - this.startsAt.getTime()) / 60_000;
  }

  overlaps(other: TimeSlot): boolean {
    return this.startsAt < other.endsAt && other.startsAt < this.endsAt;
  }

  format(): string {
    const fmt = new Intl.DateTimeFormat("en-US", {
      timeZone: this.timeZone,
      dateStyle: "medium",
      timeStyle: "short",
    });
    return `${fmt.format(this.startsAt)} to ${fmt.format(this.endsAt)}`;
  }
}

interface Booking {
  roomId: string;
  organizerEmail: string;
  slot: TimeSlot;
}

class BookingService {
  static readonly MAX_MINUTES = 240;

  constructor(private readonly bookings: Booking[] = []) {}

  book(roomId: string, organizerEmail: string, slot: TimeSlot): Booking {
    if (slot.durationMinutes > BookingService.MAX_MINUTES) throw new Error("Bookings are limited to 4 hours");
    const clash = this.bookings.find((b) => b.roomId === roomId && b.slot.overlaps(slot));
    if (clash) throw new Error(`Room is taken ${clash.slot.format()}`);
    const booking = { roomId, organizerEmail, slot };
    this.bookings.push(booking);
    return booking;
  }

  reschedule(booking: Booking, slot: TimeSlot): void {
    // Validity of the slot is already guaranteed by TimeSlot.of.
    booking.slot = slot;
  }
}

// Usage
const service = new BookingService();
const standUp = TimeSlot.of(new Date("2026-03-02T15:00:00Z"), new Date("2026-03-02T15:30:00Z"), "America/Chicago");
const booking = service.book("room-4b", "dana@example.com", standUp);
console.log(booking.slot.format(), booking.slot.durationMinutes); // "Mar 2, 2026, 9:00 AM to Mar 2, 2026, 9:30 AM" 30
```

构造函数是私有的，而 `TimeSlot.of` 会进行验证，所以一个无效的时间段不可能存在于系统中的任何地方，而 `reschedule` 免费得到了这项检查。`overlaps` 现在只接收一个有意义的类型的实参。时长和格式化有了一个人们能找到的家。时间段会防御性地复制它的日期，因为 JavaScript 的 `Date` 对象是可变的；否则，暴露一个可变类型的 `readonly` 字段会让调用方在验证之后修改一个时间段。

一句警告：如果你在引入参数对象之后就停下来，从不把行为移进去，那么你只是用一个数据泥团换来了一个[纯数据类](../纯数据类/)。这仍然是进步，因为签名变短了，而这个概念有了一个名称，但大部分价值来自第二步。

## 有效的重构手法

- [引入参数对象](../引入参数对象/)：用一个单一的对象取代一组反复出现的参数。从最常出现的签名开始。
- [提炼类](../提炼类/)：当泥团是一个类中的一组字段时，把它们拉进它们自己的类之中，并持有对它的一个引用。
- [保持对象完整](../保持对象完整/)：一旦这个对象存在了，就整体传递它，而不是在每一次调用时再把它拆成各个部分。
- [搬移函数](../搬移函数/)：把操作这个泥团的自由函数（时长、重叠、格式化）移到新的类型上。这才是这种异味真正被治愈的地方。
- [以对象取代基本类型](../以对象取代基本类型/)：在同一轮中常常也很有用，针对泥团中的单个成员，例如时区。

## 何时使用

以下是容忍这种异味是一个合理选择的情况。

- 这些值只在一两个地方一起出现，而这一组没有它自己的行为。一对传递给单次绘图调用的坐标不需要一个类。
- 你位于一个天生就是扁平的系统边界：SQL 参数、CSV 列，或者一个你无法控制的外部 API 模式。在适配器中保持扁平的形态，并在数据进入你的领域时立即转换为一个恰当的类型。
- 这个函数对性能至关重要，并且在一个紧密的循环中运行，在那里分配对象会产生可测量的影响，例如针对大型数组的数值代码。先进行性能分析；这很少是真正的瓶颈。
- 这些值只是碰巧一起出现。如果删除其中一个之后其余的仍然有意义，它们就不是一个泥团，而把它们捆绑在一起会把互不相关的想法耦合起来。

## 何时不使用

以下是你应当修复这种异味、而不是与之共存的情况。

- 同一组出现在三个或更多的签名或类之中。
- 对这一组的验证被重复了，或者在某些路径上缺失了。
- 一个缺陷来自于调换了同样类型的值。
- 你不断地编写接收整个组作为实参的辅助函数；那些辅助函数想要成为方法。
- 你正要给这一组再添加一个成员，这意味着要编辑携带它的每一个签名。

## 相关模式

- [过长参数列表](../过长参数列表/)：数据泥团是它最常见的原因之一。过长参数列表关乎的是一个签名的长度；数据泥团关乎的是同一组在许多签名和类中反复出现。
- [基本类型偏执](../基本类型偏执/)：单值的近亲。基本类型偏执在本应使用一个领域类型的地方使用了一个基本类型；数据泥团在本应使用一个领域类型的地方使用了好几个值。它们常常一起出现。
- [值对象](../值对象/)：一个泥团通常的归宿：一个不可变的、经过验证的、按值判断相等的类型。
- [纯数据类](../纯数据类/)：如果你把泥团捆绑起来、却把它的行为留在外面，你所得到的东西。
- [依恋情结](../依恋情结/)：操作一个泥团的自由辅助函数，依恋着一个尚不存在的类。
- [引入参数对象](../引入参数对象/)、[提炼类](../提炼类/)和[保持对象完整](../保持对象完整/)：解决它的重构手法。

## 参考文献与延伸阅读

- Martin Fowler，Kent Beck 参与撰写，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“DataClump”，martinfowler.com。<https://martinfowler.com/bliki/DataClump.html>
- Martin Fowler，“Introduce Parameter Object”，重构目录。<https://refactoring.com/catalog/introduceParameterObject.html>
- Martin Fowler，“Preserve Whole Object”，重构目录。<https://refactoring.com/catalog/preserveWholeObject.html>
- Martin Fowler，“ValueObject”，martinfowler.com。<https://martinfowler.com/bliki/ValueObject.html>
- Eric Evans，*Domain-Driven Design: Tackling Complexity in the Heart of Software*，Addison-Wesley，2003 年。值对象这一构建块的出处。
- William C. Wake，*Refactoring Workbook*，Addison-Wesley，2003 年。<https://www.informit.com/store/refactoring-workbook-9780321109293>
- Wikipedia，“Data clump”。<https://en.wikipedia.org/wiki/Data_clump>
