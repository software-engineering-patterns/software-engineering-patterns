---
title: 以函数取代命令
slug: 以函数取代命令
category: refactorings
kind: refactoring
summary: 把一个除了运行一项计算之外什么都不做的命令对象变回一个普通函数，使调用方不再为一个他们从来都不需要的对象付出代价。
aliases:
  - 以函数取代命令
  - Replace Command with Function
tags:
  - refactoring
  - functions
  - simplification
  - command
related:
  - 以命令取代函数
  - 命令模式
  - 内联函数
  - 提炼函数
  - 冗赘的元素
  - 夸夸其谈通用性
  - 纯函数
  - 闭包
---
# 以函数取代命令

## 概要

以函数取代命令取出一个命令对象，也就是一个其全部工作就是用一些输入被构造出来、然后通过一个 `execute` 或 `run` 方法运行的类，并把它变回一个普通的函数。你保留了行为，而去掉了繁文缛节：没有构造函数，没有代替局部变量的字段，没有两步式的“先构建再调用”。它是[以命令取代函数](../以命令取代函数/)的逆操作，而 Martin Fowler 把它加入 *Refactoring* 第 2 版，是因为那些曾经物有所值的命令常常会不再如此。

## 动机

一个命令对象是一个被包装在一个对象之中的函数。来自四人帮一书的[命令模式](../命令模式/)模式赋予了那个包装器真正的能力：你可以把它排队，记录它，撤销它，在决定运行它之前把它四处传递，或者在执行之前用额外的 setter 方法分阶段地构建它。Fowler 自己的以命令取代函数描述了另一种更朴素的用途：当一个长函数有许多纠缠在一起的局部变量时，把那些局部变量变成一个命令对象的字段，会让用[提炼函数](../提炼函数/)把这个函数拆开变得容易得多。

所有那些能力都是有代价的。要使用一个命令，读者必须理解一个类、一个构造函数、一组字段，以及一项 `execute` 必须在构造之后恰好被调用一次的惯例。调用方写的是 `new PayrollCalculator(employee, period).execute()`，而 `calculatePay(employee, period)` 本可以说出同样的事情。测试构造一个对象只是为了把它扔掉。诸如“查找所有引用”之类的工具会落在类上，而不是落在行为上。

当命令的额外能力都没有被使用时，那份代价什么都换不来。你最终落到那种境地的典型方式有：

- **纠缠已经被解开了。** 你把一个长函数变成了一个命令，以便你可以拆分它。现在各个部分都是小而清晰、接收实参的私有方法，而字段没有增加任何价值。
- **那些功能从未到来。** 有人在预期会有撤销、一个作业队列或者一个策略的[依赖注入](https://en.wikipedia.org/wiki/Dependency_injection)的情况下构建了这个命令，而这些都从来没有被接通过。那就是[夸夸其谈通用性](../夸夸其谈通用性/)。
- **一种框架习惯渗透了进来。** 那些围绕着一个命令总线成长起来的代码库，或者围绕着缺乏一等函数的语言成长起来的代码库，往往会出于习惯把每一项操作都包装在一个类之中。在 TypeScript 中，[函数是一等值](https://en.wikipedia.org/wiki/First-class_function)：你可以传递它们、存储它们，并用一个[闭包](../闭包/)闭包住状态，而无需发明一个类。
- **这个命令是一个[冗赘的元素](../冗赘的元素/)。** 它在一两个地方被调用，而且总是在同一行上先构造再执行。

Fowler 的指导很简单：如果函数并不太复杂，一个命令就是得不偿失的，你应该把它变回一个普通的函数。要问的问题是，代码库中是否有任何东西把这个命令当作一个对象，而不是当作一次延迟的函数调用来对待。如果没有，就折叠它。

## 做法

这些是 Fowler 给出的步骤，针对 TypeScript 做了扩展。每一步之后都让测试保持通过。

1. **对构造和调用一起应用[提炼函数](../提炼函数/)。** 创建一个构建命令并立即调用它的 execute 方法的函数。以命令所计算的东西为它命名。这个函数成为新的公共入口点。
2. **把每一个调用方重定向到新函数。** 搜索每一处 `new CommandName(` 以及每一个引用了这个类的地方。在开启了 `strict` 的 TypeScript 中，暂时让这个类不被导出，是一种让编译器列出遗漏之处的快捷方法。
3. **内联 execute 方法所调用的辅助方法。** 对于 execute（或另一个辅助方法）所使用的每一个私有方法，把它用[内联函数](../内联函数/)内联到 execute 方法之中，或者如果一个辅助方法有一个好名称并且确实能够独立存在，就把它保留为一个独立的模块级别函数。无论哪种方式，命令的方法都应当不再依赖于 `this`。
4. **把每一个字段变成一个局部变量或一个参数。** 由构造函数根据实参设置的字段，变成 execute 方法的参数。由 execute 计算出来的字段，变成局部的 `const` 声明，最好在它们第一次被赋值的地方声明。一次修改一个字段，并运行测试。
5. **把构造函数的实参移进 execute 之中，并把 execute 内联到包装函数之中。** 第 1 步中的包装函数现在包含了整个计算。
6. **删除命令类。** 最后一次运行测试，然后提交。

如果第 4 步显示有一个字段被许多辅助方法读取、却只在一个地方被赋值，那没有问题：把它作为一个实参传递。如果好几个字段在各处都被读取，就考虑一下这项计算终究是否真的是一个内聚的对象；参见“何时不使用”一节。

## 示例

一个薪资服务有一个为一位员工计算一个薪资周期的总薪酬的命令。它诞生于这项计算还是一个 150 行的函数的时候，当时有人使用以命令取代函数让它变得易于处理。这项计算后来已经被简化了，但这个类还留着。

```typescript
interface Employee {
  id: string;
  hourlyRateCents: number;
  isExempt: boolean;
  unionContract: boolean;
}

interface TimeEntry {
  date: string; // ISO date
  hours: number;
}

interface PayPeriod {
  start: string;
  end: string;
  entries: TimeEntry[];
}

const OVERTIME_THRESHOLD_HOURS = 40;
const OVERTIME_MULTIPLIER = 1.5;
const DOUBLE_TIME_AFTER_OVERTIME_HOURS = 12; // union contract rule

export class GrossPayCalculator {
  private totalHours = 0;
  private overtimeHours = 0;

  constructor(
    private readonly employee: Employee,
    private readonly period: PayPeriod,
  ) {}

  execute(): number {
    this.totalHours = this.period.entries.reduce((sum, e) => sum + e.hours, 0);
    this.overtimeHours = this.computeOvertimeHours();
    return this.basePay() + this.overtimePay();
  }

  private computeOvertimeHours(): number {
    if (this.employee.isExempt) return 0;
    return Math.max(0, this.totalHours - OVERTIME_THRESHOLD_HOURS);
  }

  private basePay(): number {
    const regularHours = this.totalHours - this.overtimeHours;
    return Math.round(regularHours * this.employee.hourlyRateCents);
  }

  private overtimePay(): number {
    const doubleTime = this.employee.unionContract &&
      this.overtimeHours > DOUBLE_TIME_AFTER_OVERTIME_HOURS;
    const multiplier = doubleTime ? 2 : OVERTIME_MULTIPLIER;
    return Math.round(this.overtimeHours * this.employee.hourlyRateCents * multiplier);
  }
}

// Usage, in two places in the payroll run
const gross = new GrossPayCalculator(employee, period).execute();
```

没有任何东西会把这个命令排队、记录它、重试它或者撤销它。每一个调用方都在同一行上构建它并运行它。字段 `totalHours` 和 `overtimeHours` 是伪装起来的临时变量：它们在 `execute` 中被赋值，并被辅助方法读取，这意味着只有当你以正确的顺序调用这些辅助方法时，它们才能工作。那种隐藏的顺序就是一种[临时字段](../临时字段/)异味。

**第 1 步：包装构造和调用。**

```typescript
export function grossPay(employee: Employee, period: PayPeriod): number {
  return new GrossPayCalculator(employee, period).execute();
}
```

**第 2 步：重定向调用方。** 两个调用点都变成了 `grossPay(employee, period)`，而这个类失去了它的 `export`。编译器现在确认了模块之外没有任何东西触及它。

**第 3 步和第 4 步：让辅助方法独立于 `this`。** 加班规则有着好名称，值得作为模块级别的函数保留下来，而不是把所有东西都内联。每一个都把它所需要的值作为参数接收，而两个可变的字段变成了局部常量。

```typescript
function overtimeHoursFor(employee: Employee, totalHours: number): number {
  if (employee.isExempt) return 0;
  return Math.max(0, totalHours - OVERTIME_THRESHOLD_HOURS);
}

function overtimeMultiplierFor(employee: Employee, overtimeHours: number): number {
  const doubleTime = employee.unionContract && overtimeHours > DOUBLE_TIME_AFTER_OVERTIME_HOURS;
  return doubleTime ? 2 : OVERTIME_MULTIPLIER;
}
```

**第 5 步和第 6 步：把 execute 内联到包装函数之中，并删除类。**

```typescript
export function grossPay(employee: Employee, period: PayPeriod): number {
  const totalHours = period.entries.reduce((sum, e) => sum + e.hours, 0);
  const overtimeHours = overtimeHoursFor(employee, totalHours);
  const regularHours = totalHours - overtimeHours;

  const basePay = Math.round(regularHours * employee.hourlyRateCents);
  const overtimePay = Math.round(
    overtimeHours * employee.hourlyRateCents * overtimeMultiplierFor(employee, overtimeHours),
  );
  return basePay + overtimePay;
}

// Usage
const gross = grossPay(employee, period);

// And it composes like any other function
const payroll = employees.map((e) => ({ id: e.id, grossCents: grossPay(e, periodFor(e)) }));
```

结果更短了，而更重要的是，数据流变得可见了。你可以看到 `overtimeHours` 依赖于 `totalHours`，因为它是在上一行根据后者计算出来的，而不是因为某个方法碰巧在另一个方法读取一个字段之前为它赋了值。这个函数是一个[纯函数](../纯函数/)，所以测试都只需一行，而 `grossPay` 可以直接放进 `map` 之中，这是命令在没有一个箭头函数包装的情况下从来都做不到的。

## 何时使用

- **当每一个调用方都构造命令并立即执行它时。** 两步式的调用，是表明这个对象是一个穿着戏服的函数的最清晰的迹象。
- **当命令没有撤销、排队、日志、重试或延迟执行时。** [命令模式](../命令模式/)模式存在的理由都不存在。
- **当引入命令的最初理由已经消失时。** 你引入它是为了拆开一个纠缠的函数，而纠缠已经没有了；剩下的辅助方法可以接收参数。
- **当字段实际上是临时变量时。** 在 `execute` 中被赋值、并被私有辅助方法读取的字段，隐藏了操作的顺序。局部常量会让它变得明确。
- **当你想要组合这个行为或者把它四处传递时。** 一个函数可以直接放进 `map`、一条管道或者一个[高阶函数](../高阶函数/)之中；一个命令则需要一个包装器。
- **当这个类只是因为一种你已经抛弃了的习惯或框架惯例而存在时。** 例如，在不再使用命令总线之后，那些残留下来的、只有一个方法的处理器类，就是很好的候选对象。

## 何时不使用

- **当有东西把命令当作一个对象来对待时。** 如果命令被存储在一个撤销栈之中、被序列化到一个作业队列之中、被一个调度器重试，或者被记录为审计记录，那么对象的身份以及它的字段中的数据才是重点。保留这个类。
- **当调用方分阶段地配置命令时。** Fowler 指出，一个命令可以在执行之前提供额外的方法来设置选项，这适合那些有许多可选参数的操作。如果调用方确实是在好几条语句中逐步构建它的，那么一个普通的函数会需要一个庞大的选项对象或者好几个变体。在折叠之前，把这一点与[引入参数对象](../引入参数对象/)权衡一下。
- **当命令仍然很复杂时。** 如果 execute 调用了十几个共享好几个中间值的辅助方法，那么把每一个字段都变成一个参数，会在每一个辅助方法上产生一个[过长参数列表](../过长参数列表/)。先完成简化，或者接受命令就是目前正确的形态。
- **当命令是一个已发布接口的一部分时。** 库的使用者或插件可能会构造它、子类化它，或者依赖于它的类型。移除它是一项破坏性的修改，需要一次[改变函数声明](../改变函数声明/)风格的迁移：添加函数，弃用类，以后再移除它。
- **当它为了多态而实现了一个共享接口时。** 如果十几条定价规则都实现了 `PricingRule.apply()`，并在运行时被选择，那么每一条都是一个[策略模式](../策略模式/)，而不是一个冗赘的命令。你可以用一个有着同样签名的函数取代每一条，这在 TypeScript 中常常会更好，但那是一项更宽泛的设计修改，而不是这项重构。

## 逆向重构

[以命令取代函数](../以命令取代函数/)朝着另一个方向进行。当一个函数很长、而它的局部变量让提炼函数变得痛苦时，或者当你确实需要命令的能力时（撤销、延迟执行、分阶段配置，或者一个供队列使用的统一接口），使用它。依次应用两者是很常见的：把一个函数变成一个命令以便拆开它，然后一旦各个部分都很小并且接收明确的实参，再把命令变回一个函数。Fowler 恰恰把这种往返呈现为对这一对重构的一种合理运用。

## 相关模式

- [以命令取代函数](../以命令取代函数/)：逆操作；当你需要对象的能力时，把一个函数包装在一个对象之中。
- [命令模式](../命令模式/)：其好处可以证明保留一个命令是合理的设计模式；如果那些好处都不适用，这项重构就会移除它。
- [内联函数](../内联函数/)：在做法中用于把命令的辅助方法折叠回一个函数体之中。
- [提炼函数](../提炼函数/)：在第一步中用于创建新的入口点，之后用于为由此产生的函数的各个部分命名。
- [冗赘的元素](../冗赘的元素/)：一个什么都不做的命令类所表现出来的代码异味。
- [夸夸其谈通用性](../夸夸其谈通用性/)：那些为了从未到来的灵活性而构建的命令背后的异味。
- [临时字段](../临时字段/)：只在 execute 期间保存值的字段是临时变量，在这里会变成局部变量。
- [纯函数](../纯函数/)：通常的最终状态，易于测试和组合。
- [闭包](../闭包/)：TypeScript 原生的、无需类就能为延迟执行捕获状态的方式。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 11 章“Refactoring APIs”把以命令取代函数和以函数取代命令作为一对重构来介绍。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Replace Command with Function”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/replaceCommandWithFunction.html>
- Martin Fowler，“Replace Function with Command”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/replaceFunctionWithCommand.html>
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。最初的命令模式，以撤销、排队和日志作为其驱动性的用途。
- Peter Norvig，“Design Patterns in Dynamic Languages”，1996 年。论证了许多四人帮模式（命令模式也在其中）在有了一等函数之后会变得更简单或者变得不可见。<https://norvig.com/design-patterns/>
- Kent Beck，*Implementation Patterns*，Addison-Wesley，2007 年。讨论了方法对象，也就是同样的“把函数当作对象”的手法，以及它何时会有回报。
- Wikipedia，“Command pattern”。<https://en.wikipedia.org/wiki/Command_pattern>
- Wikipedia，“Function object”。<https://en.wikipedia.org/wiki/Function_object>
