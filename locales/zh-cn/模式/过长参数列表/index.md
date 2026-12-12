---
title: 过长参数列表
slug: 过长参数列表
category: code-smells
kind: code-smell
summary: 一个接受了太多参数的函数，以至于调用点难以阅读、容易出错，而且修改起来很痛苦。
aliases:
  - 过长参数列表
  - 参数过多
  - Too Many Parameters
tags:
  - readability
  - refactoring
  - api-design
  - maintainability
related:
  - 引入参数对象
  - 保持对象完整
  - 以查询取代参数
  - 移除标记参数
  - 数据泥团
  - 标记参数
  - 基本类型偏执
  - 函数组合成类
---
# 过长参数列表

## 概要

过长参数列表是一个有着太多参数的函数签名，以至于你无法读懂一次调用并知道每一个实参的含义。调用方必须数位置，同样类型的值很容易被调换，而每一个新的选项都迫使你修改每一个调用点。在 *Refactoring* 中，Fowler 和 Beck 指出，早期的编程建议告诉人们把一切都作为参数传递，以避免[全局变量](https://en.wikipedia.org/wiki/Global_variable)，这是对的，但过长的列表最终以它们自己的方式令人困惑。解药通常是找出隐藏在参数之中的概念，并给它们命名。

## 症状

- 带有五个或更多位置实参的调用点，尤其是一连串同样类型的实参：`schedule("p_19", "dr_4", start, end, "America/Chicago", "loc_2", false, true, 30, "")`。
- 实参列表中的布尔字面量和 `null` 字面量，你只能从签名中得知它们的含义。
- 同一组参数（`start`、`end`、`timeZone`）一起出现在好几个签名之中。那一组就是一个[数据泥团](../数据泥团/)。
- 原封不动地穿过好几层传递、只为了被调用栈深处的一个函数所使用的参数（“流浪数据”）。
- 函数本可以从它已经接收的另一个实参中自己计算出来的参数。
- 添加一个新的选项意味着要编辑十几个调用点，其中大多数传递的都是默认值。
- lint 工具发出抱怨，例如 ESLint 的 `max-params` 规则。

## 危害

- **调换的实参也能通过编译。** 当两个 ID 都是字符串时，`bookAppointment(patientId, providerId, ...)` 和 `bookAppointment(providerId, patientId, ...)` 在类型上都是正确的。这个缺陷会出现在生产环境中，把一位患者预约成了一位医生。
- **调用点不可读。** `true, false, 30, null` 没有告诉读者任何东西。他们必须打开签名并数位置。
- **修改向外扩散。** 添加、移除或重新排列一个参数会触及每一个调用方。在一个已发布的 API 中，这是一个破坏性的修改。
- **隐藏的概念。** 总是一起出现的参数代表了一个概念（一个时间段、一个金额、一个地址），而这个概念没有名称，也没有家。关于这个概念的验证和行为最终散落各处。
- **是函数做得太多的信号。** 一个需要十个输入的函数，常常做出了好几个本应属于别处的决策。尤其是标志参数，意味着这个函数会根据调用者的不同而做不同的事情。
- **测试的组合爆炸。** 每一个独立的参数都会成倍增加你必须考虑的情况，而大多数组合从未被测试过。

一个列表在[元数](https://en.wikipedia.org/wiki/Arity)达到多少时会变得“过长”，是一个需要判断的问题。Robert C. Martin 的 *Clean Code* 主张零到两个参数是理想的，并认为超过三个就需要特别的理由；许多团队把 lint 的阈值设为四个或五个。数量不如另一件事重要：读者能否在不查阅任何东西的情况下理解一次调用。

## 成因

- **避免全局数据。** 显式地传递一切，是对[全局数据](../全局数据/)的一种健康反应，只是做得太过了。
- **增量式增长。** 每一个新的需求都添加一个可选参数。没有哪一次单独的修改看起来很糟糕。
- **被提取出来的函数。** 当你对一个[过长函数](../过长函数/)应用[提炼函数](../提炼函数/)时，被提取的代码所读取的每一个局部变量都变成了一个参数。
- **从字面上理解解耦。** 为了避免依赖于对象的类型，一个函数被传入单独的字段而不是一个对象，即使每一个调用方手头都有这个对象。
- **到处都是基本类型。** 没有诸如 `TimeSlot` 或 `Money` 之类的小型类型，每一个概念都不得不分散在好几个基本类型的参数之中（参见[基本类型偏执](../基本类型偏执/)）。
- **行为开关。** 为了把一个函数复用于好几个略有不同的用途而添加的标志。

## 示例

一个诊所排期服务有一个用于预约的函数。它最初有四个参数。现在它有十一个。

```typescript
export async function bookAppointment(
  patientId: string,
  providerId: string,
  startsAt: Date,
  endsAt: Date,
  timeZone: string,
  locationId: string | null,
  isTelehealth: boolean,
  sendReminder: boolean,
  reminderMinutesBefore: number,
  notes: string,
  patientEmail: string,
): Promise<Appointment> {
  // ...
}

// A call site in the front-desk API handler.
await bookAppointment(
  body.patientId, body.providerId, new Date(body.start), new Date(body.end),
  clinic.timeZone, null, true, true, 30, "", patient.email,
);
```

那个签名中隐藏着好几个不同的问题：

- `startsAt`、`endsAt` 和 `timeZone` 总是一起出现，而每一个接收它们的函数都要重新检查开始时间是否在结束时间之前。它们是一个概念：一个时间段。
- `locationId` 和 `isTelehealth` 编码的是一个带有非法组合的选择：一次没有地点的面诊，或者一次有地点的远程问诊。
- `sendReminder` 和 `reminderMinutesBefore` 是另一对，其中一个值离开了另一个就毫无意义。
- `patientEmail` 可以从 `patientId` 中查找出来；传递它会让两者可能不一致。

下面是应用了以下手法之后的结果：为时间段应用[引入参数对象](../引入参数对象/)，为就诊方式使用一个可辨识联合（参见[让非法状态无法表示](../让非法状态无法表示/)），用一个可选的提醒设置取代那对标志，并为电子邮件应用[以查询取代参数](../以查询取代参数/)。

```typescript
export class TimeSlot {
  private constructor(
    readonly startsAt: Date,
    readonly endsAt: Date,
    readonly timeZone: string,
  ) {}

  static of(startsAt: Date, endsAt: Date, timeZone: string): TimeSlot {
    if (endsAt <= startsAt) throw new RangeError("Slot must end after it starts");
    return new TimeSlot(startsAt, endsAt, timeZone);
  }

  get durationMinutes(): number {
    return (this.endsAt.getTime() - this.startsAt.getTime()) / 60_000;
  }
}

export type VisitMode =
  | { kind: "in-person"; locationId: string }
  | { kind: "telehealth" };

export interface BookingRequest {
  patientId: string;
  providerId: string;
  slot: TimeSlot;
  mode: VisitMode;
  reminder?: { minutesBefore: number };
  notes?: string;
}

export async function bookAppointment(request: BookingRequest, deps: BookingDeps): Promise<Appointment> {
  const patient = await deps.patients.get(request.patientId);
  const appointment = await deps.appointments.create({ ...request, notes: request.notes ?? "" });
  if (request.reminder) {
    await deps.reminders.schedule(patient.email, request.slot.startsAt, request.reminder.minutesBefore);
  }
  return appointment;
}

// The call site now says what it means.
await bookAppointment(
  {
    patientId: body.patientId,
    providerId: body.providerId,
    slot: TimeSlot.of(new Date(body.start), new Date(body.end), clinic.timeZone),
    mode: { kind: "telehealth" },
    reminder: { minutesBefore: 30 },
  },
  deps,
);
```

具名的字段让调换 ID 的可能性大大降低，而那些不可能的组合也消失了。`TimeSlot` 现在是一个[值对象](../值对象/)，有一个家来存放它的验证以及诸如 `durationMinutes` 之类的行为，而其他接受同样三个值的函数也可以改为接受一个 `TimeSlot`。为了更强地防止调换 ID，使用一个[品牌类型](../品牌类型/)，使 `PatientId` 和 `ProviderId` 成为不同的类型。

`deps` 参数值得说一说。诸如仓储之类的依赖是一种与请求数据不同的输入。把它们放在一个对象之中，或者通过[依赖注入](../依赖注入/)放在一个类的构造函数之中，可以让它们远离业务参数。当好几个函数共享同样的依赖时，[函数组合成类](../函数组合成类/)就是这样做的。

## 有效的重构手法

- [引入参数对象](../引入参数对象/)：用一个对象取代一组一起出现的参数。常常是一个新的领域类型的开端。
- [保持对象完整](../保持对象完整/)：当你从一个对象中取出好几个值只是为了传递它们时，改为传递这个对象。
- [以查询取代参数](../以查询取代参数/)：去掉一个函数可以从另一个参数中推导出来或者自己查找到的参数。当查找会增加一个不想要的依赖时，它的逆操作[以参数取代查询](../以参数取代查询/)才是正确的。
- [移除标记参数](../移除标记参数/)：用单独的、命名明确的函数取代一个选择行为的布尔值。
- [函数组合成类](../函数组合成类/)：当好几个函数共享同样的参数时，把那些参数变成一个类的字段。
- [以对象取代基本类型](../以对象取代基本类型/)：把相关的基本类型变成一个有意义的类型。

在 TypeScript 和 JavaScript 中，一个带有具名属性的单一选项对象，是过长位置参数列表的惯用替代品。如果你更喜欢局部名称，就在签名中解构它（`function f({ slot, mode }: BookingRequest)`）。

## 何时使用

在以下情况下，容忍一个更长的列表是合理的：

- 这些参数真正是相互独立的，并且没有自然的分组。强行把它们塞进一个名为 `Params` 的对象之中，只是增加了一个毫无意义的类型。
- 你有意地不想让一个函数依赖于一个更大的对象，以保持两个模块之间的解耦。传递三个字段，好过把一个工具模块与你的领域模型耦合在一起。
- 这个函数照搬了一个众所周知的数学签名或外部签名，例如 `clamp(value, min, max)`，或者一个与协议消息相匹配的构造函数。
- 它是一个只在一个地方使用的私有辅助函数，而调用点就紧挨着定义。
- 语言或框架强加了这个签名，例如一个有着固定形态的回调。

## 何时不使用

在以下情况下，缩短这个列表：

- 两个或更多相邻的参数有着同样的类型，并且可能会被悄无声息地调换。
- 调用点包含裸的 `true`、`false`、`null` 或数字字面量。
- 同一组参数出现在好几个函数之中。
- 这个函数是一个公共的或被广泛使用的 API 的一部分，在那里将来对这个列表的每一次修改都是一个破坏性的修改。
- 一些参数只有与其他参数组合起来才有效，或者一些组合是非法的。
- 你正要再添加一个参数。

## 相关模式

- [数据泥团](../数据泥团/)：反复出现的值的分组，它们通常作为过长参数列表的一部分出现。
- [标记参数](../标记参数/)：一个选择行为的布尔参数；过长列表中的一个常见成员。
- [基本类型偏执](../基本类型偏执/)：概念分散在好几个基本类型参数之中的原因。
- [全局数据](../全局数据/)：相反的极端；过长的参数列表常常是避免它的结果。
- [过长函数](../过长函数/)：如果机械地从一个过长函数中提取函数，可能会产生过长的参数列表。
- [值对象](../值对象/)：一个好的参数对象通常会变成的东西。
- [生成器模式](../生成器模式/)：当一个选项对象不够用时，用于构造带有许多可选部分的对象的一个选择。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年，第 3 章“Bad Smells in Code”（与 Kent Beck 合写）。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Introduce Parameter Object”，重构目录。<https://refactoring.com/catalog/introduceParameterObject.html>
- Martin Fowler，“ValueObject”，martinfowler.com。<https://martinfowler.com/bliki/ValueObject.html>
- Robert C. Martin，*Clean Code: A Handbook of Agile Software Craftsmanship*，Prentice Hall，2008 年，第 3 章“Functions”。
- Steve McConnell，*Code Complete*，第 2 版，Microsoft Press，2004 年。
- John Ousterhout，*A Philosophy of Software Design*，Yaknyam Press，2018 年。
- William C. Wake，*Refactoring Workbook*，Addison-Wesley，2003 年。
- ESLint，“max-params”规则。<https://eslint.org/docs/latest/rules/max-params>
- Wikipedia，“Code smell”。<https://en.wikipedia.org/wiki/Code_smell>
