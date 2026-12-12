---
title: 函数组合成类
slug: 函数组合成类
category: refactorings
kind: refactoring
summary: 当好几个函数作用于同一批数据时，把这些数据和那些函数聚集到一个类之中，使共享的逻辑有一个单一的家。
aliases:
  - 函数组合成类
  - Combine Functions into Class
tags:
  - refactoring
  - classes
  - cohesion
  - encapsulation
related:
  - 函数组合成变换
  - 封装记录
  - 搬移函数
  - 提炼类
  - 引入参数对象
  - 依恋情结
  - 贫血领域模型
  - 重复代码
---
# 函数组合成类

## 概要

函数组合成类找出一组都作用于同一份数据的函数，通常是因为它们都把同一条记录作为第一个实参来接收，然后把它们连同那份数据一起移进一个类之中。于是调用方会向这个对象询问它们所需要的东西，而不是把原始数据传来传去地交给一些自由函数。这个类给了共享的逻辑一个家，消除了重复的实参，并让这一簇函数作为一个概念变得可见。它是在 Martin Fowler 的 *Refactoring* 第 2 版中加入目录的。

## 动机

类是面向对象语言把数据与作用于数据的操作捆绑在一起的基本方式。当你看到一组不断伸手进入同一条记录的函数时，你看到的是一个还没有被写出来的类。典型的迹象：

- 好几个函数把同一个对象，或者同样的一小撮值，作为它们的第一个参数来接收。
- 同一个派生值在不止一个模块中被计算：“基本费用”、“加班工时”、“可用库存”。有时用的是同一个公式，有时用的是有着微妙差别的公式。
- 已经有人为其中一项计算提炼出了一个辅助函数，但它住在一个有一半调用方都不知道的工具文件之中。

Fowler 的动机一部分是消除重复，一部分是沟通。把这些函数放在一个类之上，会给它们一个对数据的共享引用，于是你可以从每一次调用中去掉那个重复的实参。它还给了其他开发者一个显而易见的地方，去查找和添加关于那份数据的逻辑。那就是最实用形式的[内聚](https://en.wikipedia.org/wiki/Cohesion_(computer_science))。

还有第二个更不引人注目的好处。一旦数据住在一个对象之中，这个对象就控制了它被读取和修改的方式。这为 Fowler 的封装那一章中的重构手法打开了大门，也意味着一个派生值永远不会过时：每一次你询问时，它都是根据当前状态计算出来的。

### 类还是变换？

目录为同一种异味提供了一个替代方案：[函数组合成变换](../函数组合成变换/)。一个变换接收原始记录，并返回一条新的记录，所有的派生值都作为字段被添加进去。这两种重构解决的是同一个重复问题，而 Fowler 在两者之间进行选择的规则与修改有关：

- 如果源数据在代码中的任何地方会被**更新**，就使用一个类。一个变换在某一时刻复制派生值；如果有人后来修改了源数据，这些副本就错了。一个类会根据当前状态重新计算。
- 如果数据在到达之后是**只读**的，而你大多是把它传进模板、序列化器或其他期待普通数据的管道之中，那么一个变换就很合适，并且能让数据保持为一个普通的值。

这个选择也取决于代码库的风格。一个倚重不可变记录和函数式管道的团队会觉得变换更自然；一个有着丰富领域模型的团队则会更喜欢类。

## 做法

1. **封装共享的数据。** 对这些函数所共有的记录应用[封装记录](../封装记录/)，使新类包装它。如果数据还没有被归组（函数接收的是零散的值），就先使用[引入参数对象](../引入参数对象/)。
2. **用[搬移函数](../搬移函数/)把每一个使用这条记录的函数移进这个类之中。** 原来用于传递记录的参数消失了，因为函数现在从 `this` 读取它。其他的参数保留。
3. **寻找这些函数之外操纵这份数据的逻辑。** 那些以内联方式根据记录计算某些东西的调用方是候选：对那段逻辑使用[提炼函数](../提炼函数/)，然后也把它移进这个类之中。
4. **每一次移动之后都运行测试。** 每一次移动都小而独立，所以一个失败的测试会直接指向最后一次修改。

如果调用方很多，就在迁移调用方的过程中把旧的自由函数保留为薄薄的委托，然后用[内联函数](../内联函数/)删除这些委托。

## 示例

一家人力派遣公司从一个工时记录服务中导入班次记录。系统中有三个不同的部分使用它们：薪资导出、经理仪表盘以及代扣税款模块。每一个都自行计算薪酬。

```typescript
// Shape of the data as it comes from the time-tracking API.
export interface ShiftRecord {
  employeeId: string;
  date: string; // ISO date, e.g. "2026-11-26"
  hoursWorked: number;
  hourlyRateCents: number;
  publicHoliday: boolean;
}

// payroll-export.ts
export function grossPayCents(shift: ShiftRecord): number {
  const regular = Math.min(shift.hoursWorked, 8);
  const overtime = Math.max(shift.hoursWorked - 8, 0);
  const multiplier = shift.publicHoliday ? 2 : 1;
  return Math.round((regular + overtime * 1.5) * shift.hourlyRateCents * multiplier);
}

// manager-dashboard.ts
export function overtimeHours(shift: ShiftRecord): number {
  return shift.hoursWorked > 8 ? shift.hoursWorked - 8 : 0;
}

// tax-withholding.ts
export function taxablePayCents(shift: ShiftRecord): number {
  // Holiday premium above base pay is untaxed under the company's (fictional) agreement.
  const regular = Math.min(shift.hoursWorked, 8);
  const overtime = Math.max(shift.hoursWorked - 8, 0);
  return Math.round((regular + overtime * 1.5) * shift.hourlyRateCents);
}
```

8 小时的阈值和 1.5 倍的加班系数出现在三个文件之中。当公司谈下一个 7.5 小时的工作日时，会有人更新其中的两个。

**第 1 步：封装记录。** 创建一个持有这条记录的类。让原始数据保持私有，并为调用方使用的字段暴露读取访问器。

```typescript
export class Shift {
  readonly #record: ShiftRecord;

  constructor(record: ShiftRecord) {
    this.#record = { ...record };
  }

  get employeeId(): string {
    return this.#record.employeeId;
  }
  get date(): string {
    return this.#record.date;
  }
  get hoursWorked(): number {
    return this.#record.hoursWorked;
  }
  get hourlyRateCents(): number {
    return this.#record.hourlyRateCents;
  }
  get publicHoliday(): boolean {
    return this.#record.publicHoliday;
  }
}
```

**第 2 步：把函数移进来。** 从最简单的 `overtimeHours` 开始，然后在共享的“正常工时加上加班工时”计算显露出来时把它提炼出来，再把两个薪酬函数移到它的上面。

```typescript
const STANDARD_DAY_HOURS = 8;
const OVERTIME_MULTIPLIER = 1.5;
const HOLIDAY_MULTIPLIER = 2;

export class Shift {
  #record: ShiftRecord; // no longer readonly: correctHours replaces it

  constructor(record: ShiftRecord) {
    if (record.hoursWorked < 0 || record.hoursWorked > 24) {
      throw new RangeError(`Invalid hoursWorked ${record.hoursWorked} for ${record.employeeId}`);
    }
    this.#record = { ...record };
  }

  get employeeId(): string {
    return this.#record.employeeId;
  }
  get date(): string {
    return this.#record.date;
  }
  get hoursWorked(): number {
    return this.#record.hoursWorked;
  }

  get regularHours(): number {
    return Math.min(this.hoursWorked, STANDARD_DAY_HOURS);
  }

  get overtimeHours(): number {
    return Math.max(this.hoursWorked - STANDARD_DAY_HOURS, 0);
  }

  get basePayCents(): number {
    const weightedHours = this.regularHours + this.overtimeHours * OVERTIME_MULTIPLIER;
    return Math.round(weightedHours * this.#record.hourlyRateCents);
  }

  get grossPayCents(): number {
    return this.#record.publicHoliday ? this.basePayCents * HOLIDAY_MULTIPLIER : this.basePayCents;
  }

  get taxablePayCents(): number {
    return this.basePayCents;
  }

  correctHours(hoursWorked: number, reason: string): void {
    if (reason.trim() === "") throw new Error("A correction needs a reason");
    this.#record = { ...this.#record, hoursWorked };
  }
}
```

注意，当 `correctHours` 到来时，`#record` 失去了它的 `readonly` 修饰符。这个修改记录了一个设计决定：这份数据现在会在到达之后发生变化，而这恰恰是 Fowler 推荐使用类而不是变换的情况。经理的一次更正会更新工时，而每一个派生值（`overtimeHours`、`grossPayCents`、`taxablePayCents`）都会立即反映出来，因为它们之中没有一个是被存储的。

**第 3 步：更新调用方。** 每一个模块都在边界上包装记录，并向对象询问。

```typescript
declare const timeTracking: { fetchShifts(month: string): Promise<ShiftRecord[]> };

const shifts = (await timeTracking.fetchShifts("2026-11")).map((r) => new Shift(r));

// payroll-export.ts
const payrollRows = shifts.map((s) => ({
  employeeId: s.employeeId,
  date: s.date,
  grossPay: (s.grossPayCents / 100).toFixed(2),
}));

// manager-dashboard.ts
const overtimeByEmployee = Map.groupBy(shifts, (s) => s.employeeId);
for (const [employeeId, employeeShifts] of overtimeByEmployee) {
  const total = employeeShifts.reduce((sum, s) => sum + s.overtimeHours, 0);
  if (total > 10) console.warn(`${employeeId} worked ${total} overtime hours this month`);
}

// tax-withholding.ts
const taxableTotal = shifts.reduce((sum, s) => sum + s.taxablePayCents, 0);
```

阈值和系数现在只出现一次。这个类可以用少数几条记录进行单元测试，而关于一个班次的新问题，例如“这个班次是否违反了休息时间规则？”，有了一个显而易见的去处。

## 何时使用

- **当三个或更多的函数把同一条记录作为它们的主要实参来接收时。** 两个可能是巧合；三个就是一簇了。
- **当同一个派生值在好几个地方被计算时。** 把计算移到类之上，会消除[重复代码](../重复代码/)以及公式逐渐分歧的风险。
- **当源数据在被创建之后会被修改时。** 类上的派生值总是根据当前状态计算出来的，所以它们不会过时。
- **当客户端代码对一条记录表现出[依恋情结](../依恋情结/)时**：它不断伸手进入记录的字段，去计算某个记录自己就能回答的东西。
- **当你想要一个强制执行不变式的地方时。** 一个构造函数和几个修改方法可以拒绝无效的数据，而换作自由函数，就得每一个都各自检查。

## 何时不使用

- **当数据是只读的、并被当作普通数据来消费时。** 如果记录经由一条管道流入模板、JSON 响应或其他序列化器，[函数组合成变换](../函数组合成变换/)会让它们保持为普通对象，并避免在每一个边界上进行包装和解包。
- **当这些函数只是共享一个类型、而不是一个目的时。** 十个碰巧接收一个 `User` 的无关辅助函数，并不属于同一个 `User` 类。那条路通向一个同时知道计费、通知和权限的[过大的类](../过大的类/)。
- **当数据不断地跨越一个序列化边界时。** 带有私有字段的类，作为实例无法在 `JSON.stringify` 和 `structuredClone` 之后存活下来。如果每一次函数调用之前都有一次解析、之后都有一次字符串化，那么一条普通的记录加上一些函数可能会更简单。
- **当这段逻辑真正属于另一个对象时。** 如果一项“加班”计算更多地依赖于员工的合同而不是班次，那么把它移到 `Shift` 之上就是找错了家。跟随这段逻辑使用得最多的数据。
- **当团队的代码库有意地采用函数式风格时。** 在一个建立在不可变记录和自由函数之上的代码库中，为一簇函数而引入的一个单独的类，可能比重复更令人意外。一个在类型旁边导出这些函数的模块，或者一个变换，可能会更合适。

## 相关模式

- [函数组合成变换](../函数组合成变换/)：针对同一种异味的替代方案；它把派生值添加到数据的一个副本之上，而不是包装数据。对于只读的数据，优先使用它。
- [封装记录](../封装记录/)：做法的第一步，把原始记录变成一个控制访问的对象。
- [搬移函数](../搬移函数/)：对每一个加入这个类的函数都会重复的步骤。
- [提炼类](../提炼类/)：相反的方向；它从一个已经长得过大的现有类中拆分出职责。
- [引入参数对象](../引入参数对象/)：当这些函数共享的是零散的值而不是一条记录时的准备步骤。
- [依恋情结](../依恋情结/)：使用另一个对象的数据多于使用自己的数据的代码所散发的异味，这项重构可以治愈它。
- [贫血领域模型](../贫血领域模型/)：数据类与位于别处的全部逻辑这一反模式；把函数组合成类是一条出路。
- [重复代码](../重复代码/)：常常最先揭示出那个缺失的类的异味。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 6 章介绍了函数组合成类，并把它与函数组合成变换进行了对比。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Combine Functions into Class”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/combineFunctionsIntoClass.html>
- Martin Fowler，“Combine Functions into Transform”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/combineFunctionsIntoTransform.html>
- Martin Fowler，“AnemicDomainModel”，martinfowler.com，2003 年。为什么没有行为的数据往往会让逻辑散落在各个服务之中。<https://martinfowler.com/bliki/AnemicDomainModel.html>
- Martin Fowler，“TellDontAsk”，martinfowler.com。把行为移到它所使用的数据旁边这一做法背后的原则。<https://martinfowler.com/bliki/TellDontAsk.html>
- Rebecca Wirfs-Brock 和 Alan McKean，*Object Design: Roles, Responsibilities, and Collaborations*，Addison-Wesley，2002 年。如何把职责分配给持有相关信息的对象。
- Craig Larman，*Applying UML and Patterns*，第 3 版，Prentice Hall，2004 年。信息专家原则：把一项职责交给拥有履行它所需信息的那个类。
- TypeScript Handbook，“Classes”，包括私有字段和访问器。<https://www.typescriptlang.org/docs/handbook/2/classes.html>
