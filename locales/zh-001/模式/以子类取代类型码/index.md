---
title: 以子类取代类型码
slug: 以子类取代类型码
category: refactorings
kind: refactoring
summary: 把一个说明对象是哪一种事物的字段变成一组子类，使因种类而异的行为可以位于每一个子类之中，而不是位于条件判断之中。
aliases:
  - 以子类取代类型码
  - 以状态/策略取代类型码
  - 提炼子类
  - Replace Type Code with State/Strategy
  - Extract Subclass
tags:
  - refactoring
  - inheritance
  - polymorphism
  - conditionals
related:
  - 移除子类
  - 以多态取代条件表达式
  - 以对象取代基本类型
  - 重复的-switch
  - 函数下移
  - 以工厂函数取代构造函数
  - 以委托取代子类
  - 基本类型偏执
---
# 以子类取代类型码

## 概要

以子类取代类型码取出一个对对象进行分类的字段（一个诸如 `"engineer"` 之类的字符串、一个枚举成员、一个整数常量），并把那个字段的每一个值都变成一个子类。一旦各个种类成为了真正的类型，那些过去位于针对这个字段的 `switch` 语句之中的行为，就可以搬移到它所属的子类之中。它出现在 Martin Fowler 的 *Refactoring* 第 2 版的第 12 章，而它通常是为[以多态取代条件表达式](../以多态取代条件表达式/)做准备的手法。

## 动机

类型码是一种完全合理的起步方式。当一个订单可以是“标准”、“加急”或“隔夜”时，一个保存着其中一个值的字段就是最简单的可行方案。麻烦会在以后出现，当同一个字段在好几个地方被检查时：

- 运费按类型进行切换。
- 送达时间估计按类型进行切换。
- 标签打印机按类型进行切换。
- 一条验证规则只在类型为“隔夜”时才适用。

那就是[重复的 switch](../重复的-switch/)异味。每一个新的种类都意味着要找出每一个 `switch` 并添加一个分支，而漏掉一个就是一个悄无声息的缺陷。子类通过把一个种类的所有行为放在一个地方来解决这个问题。添加一个种类，就添加一个类，而编译器（借助一个抽象方法）会告诉你还有什么需要实现。

还有第二个更不显眼的理由。有时字段或方法只对一个种类有意义。销售配额对一位销售人员有意义，而对一位工程师毫无意义，然而在使用类型码的情况下，每一位员工都携带着一个可为空的 `quotaCents` 字段，而每一位读者都必须记住它在什么时候会被设置。一个子类可以持有那个字段，而其他任何人都不必看到它。Fowler 明确地指出了这一点：子类让你可以表达一项特性只适用于某些种类，而一个类型码字段做不到这一点。

Fowler 描述了这项重构的两种风格：

- **直接继承。** 带有类型码的类（比如 `Employee`）得到了子类（`Engineer`、`Salesperson`）。这是最简单的选项，当类型在构造之后永远不会改变、并且这个类还没有把继承用于其他事情时，它就是可行的。
- **间接继承。** 类型码变成了它自己的一个小类（比如 `EmployeeRole`），而得到子类的是*那个*类。原来的对象持有一个角色。当种类可以在运行时改变（一位工程师被提升为经理）时，或者当原来的类已经沿着一个不同的维度拥有子类时，你就需要这种方式。*Refactoring* 的第 1 版把这种变体称为 Replace Type Code with State/Strategy（以状态/策略取代类型码），因为角色对象就是[状态模式](../状态模式/)或[策略模式](../策略模式/)模式。

如果你不确定需要哪一种，就问一问“这个对象在存活期间能否改变种类？”回答是肯定的，就意味着要用间接的方式。

## 做法

这些步骤遵循 Fowler 的第 2 版。每一步之后都运行测试。

1. **封装类型码。** 确保所有东西都通过一个 getter（`get type()`）来读取类型，而不是读取原始的字段。如果你要采用间接继承，就先应用[以对象取代基本类型](../以对象取代基本类型/)，使类型码成为一个你可以为之创建子类的类。
2. **为一个类型码值创建一个子类。** 在子类中覆写类型 getter，让它返回那个字面值。
3. **创建选择逻辑。** 构造过程必须为一个给定的类型码挑选出正确的子类，所以引入一个根据类型码进行切换、并调用匹配的构造函数的工厂函数。如果调用方直接调用 `new Employee(...)`，就先使用[以工厂函数取代构造函数](../以工厂函数取代构造函数/)。这是唯一剩下的一个 `switch`，而它是没有问题的：它恰好位于一个地方。
4. **测试。**
5. **对每一个类型码值重复第 2 到第 4 步。** 每完成一个子类之后都进行测试。
6. **从超类中移除类型码字段。** 如果外部代码仍然会询问类型（用于报表或序列化），就保留抽象的 getter。
7. **测试。**
8. **搬移行为。** 对每一个根据类型进行切换的方法使用[函数下移](../函数下移/)和[以多态取代条件表达式](../以多态取代条件表达式/)。用[字段下移](../字段下移/)下移那些只有一个种类使用的字段。

回报来自第 8 步。第 1 到第 7 步只是创建出形态；在你搬移条件判断之前，你只是增加了类，而没有消除任何复杂性。

## 示例

一个薪资模块把员工的种类存储为一个字符串，并在两个地方根据它进行切换。

```typescript
type EmployeeType = "engineer" | "salesperson" | "manager";

export class Employee {
  constructor(
    readonly name: string,
    readonly type: EmployeeType,
    readonly baseSalaryCents: number,
    readonly quarterlySalesCents = 0, // only meaningful for salespeople
    readonly reportCount = 0, // only meaningful for managers
  ) {}

  monthlyPayCents(): number {
    const base = Math.round(this.baseSalaryCents / 12);
    switch (this.type) {
      case "engineer":
        return base;
      case "salesperson":
        return base + Math.round(this.quarterlySalesCents * 0.05 / 3);
      case "manager":
        return base + this.reportCount * 10_000;
    }
  }

  onCallEligible(): boolean {
    switch (this.type) {
      case "engineer":
        return true;
      case "salesperson":
      case "manager":
        return false;
    }
  }
}

const staff = [
  new Employee("Ana", "engineer", 132_000_00),
  new Employee("Ben", "salesperson", 84_000_00, 450_000_00),
  new Employee("Chloe", "manager", 150_000_00, 0, 6),
];
```

每一次构造函数调用都必须知道哪些可选实参适用于哪一个种类，而 `new Employee("Dev", "engineer", 120_000_00, 900_000_00)` 可以顺利通过编译，即使一名工程师身上的销售额是毫无意义的。

**第 1 到第 5 步：子类和一个工厂。** 类型 getter 变成了抽象的，每一个子类返回它的字面值，而一个工厂挑选出子类。

```typescript
export abstract class Employee {
  constructor(readonly name: string, readonly baseSalaryCents: number) {}

  abstract get type(): EmployeeType;
  abstract monthlyPayCents(): number;

  onCallEligible(): boolean {
    return false;
  }

  protected baseMonthlyCents(): number {
    return Math.round(this.baseSalaryCents / 12);
  }
}

export class Engineer extends Employee {
  get type(): EmployeeType {
    return "engineer";
  }
  monthlyPayCents(): number {
    return this.baseMonthlyCents();
  }
  override onCallEligible(): boolean {
    return true;
  }
}

export class Salesperson extends Employee {
  static readonly COMMISSION_RATE = 0.05;

  constructor(name: string, baseSalaryCents: number, readonly quarterlySalesCents: number) {
    super(name, baseSalaryCents);
  }
  get type(): EmployeeType {
    return "salesperson";
  }
  monthlyPayCents(): number {
    const commission = (this.quarterlySalesCents * Salesperson.COMMISSION_RATE) / 3;
    return this.baseMonthlyCents() + Math.round(commission);
  }
}

export class Manager extends Employee {
  static readonly PER_REPORT_CENTS = 10_000;

  constructor(name: string, baseSalaryCents: number, readonly reportCount: number) {
    super(name, baseSalaryCents);
  }
  get type(): EmployeeType {
    return "manager";
  }
  monthlyPayCents(): number {
    return this.baseMonthlyCents() + this.reportCount * Manager.PER_REPORT_CENTS;
  }
}
```

**第 3 步的细节。** 来自数据库或 HTTP 请求的数据仍然携带着字符串。工厂是把那个字符串变成一个类型的唯一地方。

```typescript
interface EmployeeRecord {
  name: string;
  type: EmployeeType;
  baseSalaryCents: number;
  quarterlySalesCents?: number;
  reportCount?: number;
}

export function createEmployee(record: EmployeeRecord): Employee {
  switch (record.type) {
    case "engineer":
      return new Engineer(record.name, record.baseSalaryCents);
    case "salesperson":
      return new Salesperson(record.name, record.baseSalaryCents, record.quarterlySalesCents ?? 0);
    case "manager":
      return new Manager(record.name, record.baseSalaryCents, record.reportCount ?? 0);
  }
}

const payroll = [
  createEmployee({ name: "Ana", type: "engineer", baseSalaryCents: 132_000_00 }),
  createEmployee({ name: "Ben", type: "salesperson", baseSalaryCents: 84_000_00, quarterlySalesCents: 450_000_00 }),
  createEmployee({ name: "Chloe", type: "manager", baseSalaryCents: 150_000_00, reportCount: 6 }),
];

for (const e of payroll) {
  console.log(e.name, e.type, e.monthlyPayCents(), e.onCallEligible());
}
```

注意发生了什么变化。`monthlyPayCents` 和 `onCallEligible` 中的 `switch` 语句不见了。`quarterlySalesCents` 只存在于 `Salesperson` 之上，所以它再也不会被意外地设置到一位工程师身上了。添加一个 `Contractor` 种类意味着添加一个类和一个工厂分支；抽象的 `monthlyPayCents` 会让编译器在你编写出薪酬规则之前拒绝构建。因为 `EmployeeType` 是一个联合类型，TypeScript 还会检查工厂的 `switch` 是否是穷尽的。

**间接变体。** 假设人们会获得晋升。使用直接的子类，一个 `Engineer` 对象无法变成一个 `Manager`；你将不得不创建一个新的对象，并更新每一个指向它的引用。改为让角色成为拥有子类的那个东西：

```typescript
abstract class Role {
  abstract readonly type: EmployeeType;
  abstract monthlyPayCents(baseMonthlyCents: number): number;
}

class EngineerRole extends Role {
  readonly type = "engineer";
  monthlyPayCents(base: number): number {
    return base;
  }
}

class ManagerRole extends Role {
  readonly type = "manager";
  constructor(readonly reportCount: number) {
    super();
  }
  monthlyPayCents(base: number): number {
    return base + this.reportCount * 10_000;
  }
}

class StaffMember {
  constructor(readonly name: string, private baseSalaryCents: number, private role: Role) {}

  promote(newRole: Role): void {
    this.role = newRole;
  }
  monthlyPayCents(): number {
    return this.role.monthlyPayCents(Math.round(this.baseSalaryCents / 12));
  }
}

const ana = new StaffMember("Ana", 132_000_00, new EngineerRole());
ana.promote(new ManagerRole(4));
console.log(ana.monthlyPayCents());
```

这是在主类上使用组合而不是继承，而它与当你从一个最终被证明过于僵化的层次结构出发、使用[以委托取代子类](../以委托取代子类/)时所到达的形态是一样的。

**一个 TypeScript 特有的替代方案。** 在 TypeScript 中，你常常可以通过使用一个[带标签的联合类型](https://en.wikipedia.org/wiki/Tagged_union)（一个可辨识联合类型），在不使用类的情况下获得大部分好处：每个种类一个对象类型，每一个都带有一个字面的 `type` 字段，再加上根据它进行 `switch` 并带有穷尽性检查的函数。这会让特定于种类的字段保持在正确的变体之上。不过，它并不能消除 `switch` 语句。当行为因种类而有很大差异、而你想要按种类把它组织在一起时，选择类；当数据因种类而异、而操作很少并且一起变化时，选择联合类型。

## 何时使用

- **当好几个函数根据同一个类型字段进行切换时。** 否则每一个新的种类都会触及所有这些函数。这是经典的触发条件。
- **当某些字段或方法只对某些种类有意义时。** 子类让类型系统说出“只有销售人员才有配额”，而不是靠一条注释。
- **当你即将应用以多态取代条件表达式时。** 你需要子类来为各个分支提供安放之处。
- **当种类的集合是开放的、并且不断增长时。** 新的产品类型、新的支付方式、新的通知渠道：添加一个类比编辑每一个 `switch` 更廉价、更安全。
- **当种类可以在运行时改变时，使用间接形式。** 把变化放进一个角色或状态对象之中，使主对象保持它的身份。

## 何时不使用

- **当类型码只是数据时。** 如果没有任何东西根据它进行分支，或者它只是被显示和存储，那么子类只会增加繁文缛节，而没有任何收益。一个联合类型或一个枚举就足够了。
- **当只有一个地方的一个 `switch` 时。** 一个控制得很好的条件判断，比三个类更容易阅读。在求助于一个层次结构之前，等待第二个或第三个 switch 的出现。
- **当各个种类只在常量上有所不同时。** 如果 `Engineer` 和 `Manager` 只会在一个费率或一个标签上有所不同，一张查找表或一个字段就能完成这项工作。那种情况正是[移除子类](../移除子类/)所要撤销的。
- **当对象可以改变种类、而你却正打算使用直接继承时。** 你最终会为了“改变它们的类”而复制对象。改为使用间接形式。
- **当这个类已经在一个不同的维度上拥有子类时。** 同时在两个维度上创建子类，会产生组合爆炸（`ExpressDomesticOrder`、`ExpressInternationalOrder`……）。使用间接形式，或者委托。
- **当数据不断地跨越一个序列化边界时。** 如果每一个对象都来自 JSON 并回到 JSON，那么一个可辨识联合类型可能比那些你必须在每一次请求时都重新水合的类更合适。

## 逆向重构

[移除子类](../移除子类/)是它的逆操作。当子类不再物有所值时使用它：它们只在一两个常量上有所不同，或者证明它们存在合理的行为已经搬移到了别处。

## 相关模式

- [移除子类](../移除子类/)：逆操作，把子类折叠回一个类型字段。
- [以多态取代条件表达式](../以多态取代条件表达式/)：把每一个 `switch` 分支搬移到它的子类之中的后续步骤。
- [以对象取代基本类型](../以对象取代基本类型/)：间接变体的第一步，把类型码变成一个你可以为之创建子类的类。
- [重复的 switch](../重复的-switch/)：这项重构最常处理的异味。
- [基本类型偏执](../基本类型偏执/)：一个类型码就是一个代替某个概念的基本类型。
- [以工厂函数取代构造函数](../以工厂函数取代构造函数/)：为了让构造过程可以选择子类而需要它。
- [函数下移](../函数下移/)：把特定于种类的行为搬移到你刚刚创建的子类之中。
- [以委托取代子类](../以委托取代子类/)：当你构建的层次结构最终被证明过于僵化时的逃生舱口。
- [状态模式](../状态模式/)和[策略模式](../策略模式/)：间接变体背后的设计模式。

## 参考文献与延伸阅读

- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 2 版，Addison-Wesley，2018 年。第 12 章“Dealing with Inheritance”涵盖了以子类取代类型码的直接和间接两种变体。<https://martinfowler.com/books/refactoring.html>
- Martin Fowler，“Replace Type Code with Subclasses”，Refactoring 目录，refactoring.com。<https://refactoring.com/catalog/replaceTypeCodeWithSubclasses.html>
- Martin Fowler，*Refactoring: Improving the Design of Existing Code*，第 1 版（与 Kent Beck、John Brant、William Opdyke 和 Don Roberts 合著），Addison-Wesley，1999 年。包括独立的 Replace Type Code with Subclasses 和 Replace Type Code with State/Strategy 两项重构。
- Erich Gamma、Richard Helm、Ralph Johnson 和 John Vlissides，*Design Patterns: Elements of Reusable Object-Oriented Software*，Addison-Wesley，1994 年。间接变体所使用的状态模式和策略模式。
- Joshua Kerievsky，*Refactoring to Patterns*，Addison-Wesley，2004 年。“Replace Conditional Logic with Strategy”和“Replace State-Altering Conditionals with State”扩展了这项重构。
- TypeScript 手册，“Narrowing”，包括可辨识联合类型和穷尽性检查。<https://www.typescriptlang.org/docs/handbook/2/narrowing.html>
- TypeScript 手册，“Classes”，包括抽象类和抽象成员。<https://www.typescriptlang.org/docs/handbook/2/classes.html>
- Wikipedia，“Inheritance (object-oriented programming)”。<https://en.wikipedia.org/wiki/Inheritance_(object-oriented_programming)>
